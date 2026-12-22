"""Tiny stand-in for Qwen3-VL + its processor, for the CPU smoke test only (no model weights loaded).

FakeProcessor follows the parts of the real processor that train.py relies on: the Qwen3-VL chat
template (system -> user with <|vision_start|><|image_pad|><|vision_end|> before the text ->
"<|im_start|>assistant\\n"), one <|image_pad|> expanded to (h/32)*(w/32) tokens after smart_resize,
left padding for batched generation, and byte-level token ids. FakeVLM is a small GRU language model
with an image projection; its whole state dict stands in for the LoRA adapter.
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from types import SimpleNamespace

import torch
from torch import nn

from common import smart_resize

SPECIALS = ["<|endoftext|>", "<|im_start|>", "<|im_end|>", "<|vision_start|>", "<|vision_end|>", "<|image_pad|>"]
SPECIAL_IDS = {t: 256 + i for i, t in enumerate(SPECIALS)}
VOCAB = 256 + len(SPECIALS)
_SPLIT = re.compile("(" + "|".join(re.escape(t) for t in SPECIALS) + ")")
FAKE_MAX_PIXELS = 128 * 128


class FakeTokenizer:
    padding_side = "right"
    pad_token_id = SPECIAL_IDS["<|endoftext|>"]
    eos_token_id = SPECIAL_IDS["<|im_end|>"]

    def encode(self, text: str, add_special_tokens: bool = False) -> list[int]:
        ids = []
        for part in _SPLIT.split(text):
            if not part:
                continue
            if part in SPECIAL_IDS:
                ids.append(SPECIAL_IDS[part])
            else:
                ids.extend(part.encode("utf-8"))
        return ids

    def __call__(self, text, add_special_tokens: bool = False):
        return {"input_ids": self.encode(text)}

    def convert_tokens_to_ids(self, tok: str) -> int:
        return SPECIAL_IDS[tok]

    def decode(self, ids, skip_special_tokens: bool = False) -> str:
        out, buf = [], bytearray()
        for i in [int(x) for x in ids]:
            if i < 256:
                buf.append(i)
                continue
            out.append(buf.decode("utf-8", "replace"))
            buf = bytearray()
            if not skip_special_tokens:
                out.append(SPECIALS[i - 256])
        out.append(buf.decode("utf-8", "replace"))
        return "".join(out)


class FakeImageProcessor:
    def __init__(self, max_pixels: int):
        self.size = {"longest_edge": max_pixels, "shortest_edge": 32 * 32}
        self.patch_size, self.merge_size = 16, 2


class FakeProcessor:
    def __init__(self, max_pixels: int = FAKE_MAX_PIXELS):
        self.tokenizer = FakeTokenizer()
        self.image_processor = FakeImageProcessor(max_pixels)

    @staticmethod
    def apply_chat_template(messages, tokenize: bool = False, add_generation_prompt: bool = False) -> str:
        """Python mirror of the Qwen3-VL chat template (no tools / video) for system + user + assistant."""
        s = ""
        if messages and messages[0]["role"] == "system":
            c = messages[0]["content"]
            s += "<|im_start|>system\n" + (c if isinstance(c, str) else "".join(x.get("text", "") for x in c))
            s += "<|im_end|>\n"
        for m in messages:
            if m["role"] not in ("user", "assistant"):
                continue
            s += "<|im_start|>" + m["role"] + "\n"
            if isinstance(m["content"], str):
                s += m["content"]
            else:
                for c in m["content"]:
                    if c.get("type") == "image" or "image" in c or "image_url" in c:
                        s += "<|vision_start|><|image_pad|><|vision_end|>"
                    elif "text" in c:
                        s += c["text"]
            s += "<|im_end|>\n"
        if add_generation_prompt:
            s += "<|im_start|>assistant\n"
        return s

    def grid(self, image) -> tuple[int, int]:
        w, h = image.size
        hh, ww = smart_resize(h, w, factor=32, min_pixels=self.image_processor.size["shortest_edge"],
                              max_pixels=self.image_processor.size["longest_edge"])
        return hh // 32, ww // 32

    def __call__(self, text=None, images=None, return_tensors="pt", padding=False, **kw):
        seqs, feats, grids = [], [], []
        for t, img in zip(text, images):
            gh, gw = self.grid(img)
            n = gh * gw
            seqs.append(self.tokenizer.encode(t.replace("<|image_pad|>", "<|image_pad|>" * n)))
            small = img.convert("RGB").resize((gw, gh))
            px = torch.tensor(list(small.getdata()), dtype=torch.float32) / 255.0  # (n, 3)
            feats.append(px)
            grids.append([1, gh * 2, gw * 2])
        if len(seqs) > 1 and not padding and len({len(x) for x in seqs}) > 1:
            raise ValueError("batch of different lengths needs padding=True")
        L = max(len(x) for x in seqs)
        pad = self.tokenizer.pad_token_id
        ids, mask = [], []
        for x in seqs:
            k = L - len(x)
            if self.tokenizer.padding_side == "left":
                ids.append([pad] * k + x)
                mask.append([0] * k + [1] * len(x))
            else:
                ids.append(x + [pad] * k)
                mask.append([1] * len(x) + [0] * k)
        return {"input_ids": torch.tensor(ids), "attention_mask": torch.tensor(mask),
                "pixel_values": torch.cat(feats, 0), "image_grid_thw": torch.tensor(grids)}


class FakeVLM(nn.Module):
    def __init__(self, dim: int = 48):
        super().__init__()
        self.emb = nn.Embedding(VOCAB, dim)
        self.img = nn.Linear(3, dim)
        self.rnn = nn.GRU(dim, dim, batch_first=True)
        self.head = nn.Linear(dim, VOCAB)
        self.pad_image = SPECIAL_IDS["<|image_pad|>"]

    def _embed(self, input_ids, attention_mask, pixel_values):
        x = self.emb(input_ids)
        if pixel_values is not None:
            pos = (input_ids == self.pad_image).nonzero(as_tuple=False)
            if len(pos):
                x = x.clone()
                x[pos[:, 0], pos[:, 1]] = x[pos[:, 0], pos[:, 1]] + self.img(pixel_values[: len(pos)])
        if attention_mask is not None:
            x = x * attention_mask.unsqueeze(-1).to(x.dtype)
        return x

    def forward(self, input_ids, attention_mask=None, labels=None, pixel_values=None, image_grid_thw=None, **kw):
        h, _ = self.rnn(self._embed(input_ids, attention_mask, pixel_values))
        logits = self.head(h)
        loss = None
        if labels is not None:
            loss = nn.functional.cross_entropy(logits[:, :-1].reshape(-1, VOCAB), labels[:, 1:].reshape(-1),
                                               ignore_index=-100)
        return SimpleNamespace(loss=loss, logits=logits)

    @torch.no_grad()
    def generate(self, input_ids, attention_mask=None, pixel_values=None, image_grid_thw=None,
                 max_new_tokens: int = 512, eos_token_id=None, pad_token_id=None, **kw):
        eos = set(eos_token_id if isinstance(eos_token_id, (list, tuple)) else [eos_token_id])
        h, state = self.rnn(self._embed(input_ids, attention_mask, pixel_values))
        nxt = self.head(h[:, -1]).argmax(-1)
        done = torch.zeros(len(input_ids), dtype=torch.bool)
        out = []
        for _ in range(max_new_tokens):
            tok = torch.where(done, torch.full_like(nxt, pad_token_id), nxt)
            out.append(tok)
            done = done | torch.tensor([int(t) in eos for t in tok])
            if bool(done.all()):
                break
            h, state = self.rnn(self.emb(tok).unsqueeze(1), state)
            nxt = self.head(h[:, -1]).argmax(-1)
        return torch.cat([input_ids, torch.stack(out, 1)], 1)


class FakeBackend:
    """Same interface as train.QwenBackend; used with `--backend fake` (CPU smoke test)."""

    name = "fake"

    def __init__(self, base_model: str, image_size: int, device: str = "cpu"):
        self.device = device
        self.processor = FakeProcessor()
        tok = self.processor.tokenizer
        self.im_end_id = tok.convert_tokens_to_ids("<|im_end|>")
        self.eos_ids = [self.im_end_id, tok.convert_tokens_to_ids("<|endoftext|>")]
        self.pad_id = tok.pad_token_id

    def load_model(self, rank: int, alpha: int, dropout: float, adapter_dir=None):
        model = FakeVLM()
        if adapter_dir is not None:
            model.load_state_dict(torch.load(Path(adapter_dir) / "adapter_model.bin", weights_only=True))
        return model.to(self.device)

    def trainable(self, model):
        return [p for p in model.parameters() if p.requires_grad]

    def save_adapter(self, model, out_dir) -> None:
        out = Path(out_dir)
        out.mkdir(parents=True, exist_ok=True)
        torch.save(model.state_dict(), out / "adapter_model.bin")
        (out / "adapter_config.json").write_text(json.dumps({"fake": True, "peft_type": "FAKE"}) + "\n")

    def generate(self, model, batch, max_new_tokens: int):
        return model.generate(**batch, max_new_tokens=max_new_tokens, eos_token_id=self.eos_ids,
                              pad_token_id=self.pad_id)

    def gpu_mem_mb(self) -> int:
        return 0

    def versions(self) -> dict:
        return {"torch": torch.__version__, "backend": "fake (CPU smoke test)"}
