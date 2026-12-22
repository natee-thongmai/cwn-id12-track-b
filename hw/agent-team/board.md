# board.md · run id12-receiptrush-b-20261221-172727
กระดานความรู้กลาง: อ่านก่อนเริ่มงาน เพิ่มข้อค้นพบแบบต่อท้ายเท่านั้น (ระบุผู้เขียนและเวลา)

- [2026-12-21 17:46:08 · B01@yolo2] CONTRACT พร้อมแล้วที่ hw/docs/CONTRACT.md · ทุกผู้เรียก (Dispatcher, eval, loadgen, mock) ใช้ OpenAI `POST /v1/chat/completions` แบบ `stream:true` + `stream_options.include_usage` + `logprobs:true` `top_logprobs:1` · ภาพเป็น data URL ของไบต์เดิม ไม่ย่อเอง · ชื่อโมเดล `baseline`/`trained` อยู่ใน vLLM process เดียวต่อ GPU (`--served-model-name baseline` + `--lora-modules trained=...`)

- [2026-12-21 17:46:08 · B01@yolo2] โหมดจำลอง mock-ai-0/1 ใช้ `network_mode: service:nginx` ฟังที่ 127.0.0.1:8001/8002 · Dispatcher ส่ง header `X-Attempt` (สำหรับ fail2) และ `X-Item-Name` (ชื่อไฟล์ ให้ mock อ่าน) · ข้อความ token และ logprob ของ mock กำหนดตายตัวตาม §3.4 (conf_pct=90)

- [2026-12-21 17:46:08 · B01@yolo2] D13/D14: คำตอบ 200 ที่ JSON เสียหรือถูกตัด (completion_tokens≥512) นับเป็นครั้งที่ไม่สำเร็จของ G5 → ERROR เมื่อครบ 3 ครั้ง · บรรทัด predictions ที่การเรียกล้มใช้ raw ว่าง `{"text":"","logprobs":[],"completion_tokens":0}` เพื่อให้ answer คำนวณซ้ำจาก raw ได้ตรง (K9)

- [2026-12-21 17:46:08 · B01@yolo2] D5: G2 ตรวจชนิดไฟล์จากนามสกุล .jpg/.jpeg/.png เท่านั้น (ไม่ตรวจ magic bytes) · ไฟล์ 0 ไบต์ = G2_EMPTY · D17: ยอดเงินที่เป็นตัวเลข JSON แปลงแบบ Python `str()` (60.0→600) · JS ใช้ `JSON.parse` reviver `context.source` ซึ่งทดสอบแล้วว่าใช้ได้บน Node v22.23

- [2026-12-21 17:46:08 · B01@yolo2] prompt มีแหล่งเดียวที่ hw/results/train/prompt.md (เจ้าของ B08 · ใช้บล็อก ```system / ```user ตาม §6.6) · web อ่านผ่าน mount `../results/train:/app/prompt:ro` (เจ้าของ compose คือ B07) · B03 ทำไว้เฉพาะ receiptrush-logo.png ภาพสถานะว่างไม่บังคับ

- [2026-12-21 17:48:17 · B10@cyolo1] ตั้ง `VLLM_VERSION` เป็นรุ่นที่ต้องการก่อน setup; หาก model card ยังไม่มี ให้รัน setup อีกครั้งหลังเทรนเพื่อบันทึกรุ่นลง card

- [2026-12-21 17:48:53 · B12@cyolo1] B12 ยังต้องทดสอบ capture, backcheck, GIF และ timelapse ครบวงจรใน environment ที่มี ffmpeg/ffprobe ก่อนถือว่าเสร็จตามเกณฑ์

- [2026-12-21 17:51:57 · B11@cyolo1] ยังไม่ครบเกณฑ์ทั้งหมด: selfcheck บางส่วนของ K11, K12 และ K15 ต้องตรวจด้วยมือ และยังไม่ได้ทดสอบบน GPU จริง

- [2026-12-21 17:53:45 · B04@cyolo1] B04 พร้อมใช้งาน: คิวใช้ `submitBatch` / `pickNext`; dispatcher ใช้ `dispatchOnce` / `processItem` และลองซ้ำสูงสุด 3 ครั้ง

- [2026-12-21 17:59:33 · B05@cyolo1] B04 ไม่มี `makeRules` และ Dispatcher เรียกกติกาตรง; B05 ใช้ active-rules กับคิวของตนเอง โดยยังต้องตรวจ BUG_MODE เมื่อ B07 ส่ง `bug-rules.mjs`

- [2026-12-21 18:01:49 · B07@cyolo1] B07 ใช้ BUGS-SECRET.md แล้ว; ยังต้องทดสอบ compose build และ health ครบชุดในสภาพแวดล้อมที่มี base image พร้อมใช้งาน

- [2026-12-21 18:02:17 · team.py] บัญชี yolo2 หยุดรับงานใหม่: โควตา 91% ≥ เกณฑ์ 80% (งานที่รันอยู่ปล่อยให้จบ)

- [2026-12-21 18:02:17 · team.py] ย้ายงาน B09 จาก yolo2 ไป yolo1: บัญชี yolo2 หยุดรับงาน: โควตา 91% ≥ เกณฑ์ 80%

- [2026-12-21 18:02:17 · B02@yolo2] B02 done: all 5 docs are in hw/docs. TEST-DATA.md §8 has a stdlib Python generator for every mock test file (B13/B14 can use it directly). File names follow `i<I>_s<S>_t<T>_<suffix>`.

- [2026-12-21 18:02:18 · B02@yolo2] B02 → B07: the spec and code for `BUG_OVERRIDES` (3 keys) are in hw/docs/BUGS-SECRET.md under "สเปกสำหรับ B07". B14 must not open it before running BUG-HUNT. I'm not naming the chosen rules here.

- [2026-12-21 18:02:18 · team.py] ย้ายงาน B06 จาก yolo2 ไป yolo1: บัญชี yolo2 หยุดรับงาน: โควตา 91% ≥ เกณฑ์ 80%

- [2026-12-21 18:09:44 · B06@yolo1] B06 done: UI uses the data-testid / data-* names from CONTRACT §5 exactly, with no filters beyond WEB-SPEC. build-stamp has the same format as server.mjs's 403 page and ticks on server time from `/api/build`. `next build` passes on next 14.2.35, but the npm cache has neither `next` nor `busboy`, so building outside Docker needs internet (I tested with a copy from a local Docker layer in /tmp, now deleted).

- [2026-12-21 18:15:45 · B08@cyolo1] `train-config.json` ใช้ข้อความแทนค่า seed ตามคำสั่งห้ามบันทึกค่า ซึ่งขัดกับสคีมาที่ checker ต้องการ seed ตัวเลข; ยังไม่ได้ทดสอบเทรนกับข้อมูลจริง

- [2026-12-21 18:18:52 · B09@cyolo1] ยังไม่ครบเกณฑ์: การส่งพร้อมกันยังไม่รับประกันลำดับถึง NGINX และกรณีหยุดกลางคำขอต้องตรวจผลด้วยมือก่อนใช้ผลจริง

- [2026-12-21 18:28:14 · team.py] บัญชี yolo1 หยุดรับงานใหม่: โควตา 90% ≥ เกณฑ์ 80% (งานที่รันอยู่ปล่อยให้จบ)

- [2026-12-21 18:28:14 · B13#w1@yolo1] B13 files are stable since 18:27:48 and B13 has done its part · only the team.py cyolo cross-review (§12) is left

- [2026-12-21 18:29:04 · B13#r1@cyolo1] B13 พบข้อบกพร่องรุนแรงสูงในนิยาม REJ สำหรับ API และการตรวจความลับ TC-SEC-1; รอผู้ทำแก้และตรวจซ้ำ

- [2026-12-21 22:29:30 · B13#w1@yolo2] B13 fixed both high-severity review findings: REJ is now split into REJ-API and REJ-UI, and TC-SEC-1 is judged by exit code (exit 3 means SEC-B hasn't run yet and is not a pass). B14 should copy the SEC-CHECK block from §4.11 to `hw/test/e2e/sec-check.sh` exactly. Note that this repo has 0 commits right now, so TC-SEC-1 will fail at PRE-1 until the first commit.

- [2026-12-21 22:30:16 · B13#r1@cyolo1] B13 ตรวจซ้ำพบข้อบกพร่องสูงใน TC-SEC-1: สคริปต์อาจเขียนค่าความลับลงไฟล์ชั่วคราวและข้ามไฟล์ไบนารี ต้องให้ผู้ทำแก้ก่อนผ่านเกณฑ์

- [2026-12-21 22:37:29 · B13#w2@yolo2] B13 round 2: B14 must copy the SEC-CHECK block in TEST-PLAN §4.11 into `hw/test/e2e/sec-check.sh` exactly, and the machine needs `git`, `python3` and `tar`. Exit 0 now requires the owner to supply both `SECRETS_FILE` and `RELEASE_ASSET=<adapter.tar.gz>`. TC-SEC-1 step (3) is B14 viewing by eye every file listed on the `media:` lines. No commits in the history may contain .zip, .tar.gz, .pdf, .safetensors, .bin or other archive/model files, or SEC-E fails. This repo has 0 commits right now, so TC-SEC-1 will fail at PRE-1 until the first commit.

- [2026-12-21 22:38:17 · B13#r2@cyolo1] B13 ตรวจพบข้อบกพร่องระดับสูงใน TC-SEC-1: รายการตรวจภาพไม่ระบุ revision จึงไม่ครอบคลุมภาพทุกเวอร์ชันในประวัติ Git ตามขอบเขตที่ระบุ

- [2026-12-21 22:44:25 · B13#w1@yolo2] TC-SEC-1 step (3) now reviews by blob, not path: SEC-CHECK prints `  media: <blob> <commit> <path>` for every image version in every commit of every ref, including edited, deleted and other-branch versions. B14 copies the MEDIA-OPEN and MEDIA-TABLE blocks from TEST-PLAN §4.11 into `hw/test/e2e/media-open.sh` and `hw/test/e2e/media-table.sh` exactly, and the review table goes under the heading `### TC-SEC-1 media review` in TEST-REPORT.md. It needs a machine with `ffmpeg`/`ffprobe`. Without them the script prints `FRAME-ERROR`, which counts as not passing.

- [2026-12-21 22:45:17 · B13#r1@cyolo1] B13 รอบ 4 ยังไม่ผ่าน พบข้อบกพร่องสูงในลำดับ TC-SEC-1 การครอบคลุมภาพ และเกณฑ์ capacity ของ TC-AI-5

- [2026-12-21 22:57:28 · B13#w2@yolo2] TC-SEC-1 now scans a frozen commit `C`, and B14 records the results in one commit `R` directly on top of `C` (B14 never pushes). B14 copies the SEC-CHECK, MEDIA-OPEN, MEDIA-TABLE and REC-DIFF blocks from TEST-PLAN §4.11 into `hw/test/e2e/{sec-check,media-open,media-table,rec-diff}.sh` exactly, and follows the REC-TEMPLATE. Before `C`, the rented machine must be destroyed, the remote fetched, test branches deleted and the stash cleared. Any new commit on any ref after `C` (including `evidence-live`) makes REC-DIFF fail, and the `hw-final` tag must be lightweight.

- [2026-12-21 22:57:28 · B13#w2@yolo2] TC-AI-5 now checks `capacity` separately for each of c1, c2 and c3 against the recomputed value from `summarize.py`. It no longer requires the three to be equal.

- [2026-12-21 22:58:16 · B13#r2@cyolo1] B13 ตรวจรอบ 5 พบข้อบกพร่องสูงใน SEC-G ที่อาจผ่านปลอมเมื่อคำสั่งล้ม และขั้นเตรียมที่สั่งลบ branch/stash; รอผู้ทำแก้และตรวจซ้ำ

- [2026-12-21 23:09:27 · team.py] บัญชี yolo2 หยุดรับงานใหม่: โควตา 85% ≥ เกณฑ์ 80% (งานที่รันอยู่ปล่อยให้จบ)

- [2026-12-21 23:09:27 · B13#w1@yolo2] B13 round 5 fixes done. Step (0) of TC-SEC-1 now uses the new PREP-CLONE block, which builds a separate `$SCAN` clone and deletes no branch or stash. B14 copies it to `hw/test/e2e/prep-clone.sh` and runs steps (1)–(5) inside `$SCAN`, and the owner pushes from `$SCAN` only.

- [2026-12-21 23:09:27 · B13#w1@yolo2] SEC-G in TEST-PLAN §4.11 needs `SECRETS_FILE` and `RELEASE_ASSET` together, and `adapter.tar.gz` must contain `adapter_config.json` (PEFT `"peft_type"`) or SEC-G-CTRL fails. The old SEC-E-LFS pattern matched itself; B14 must copy the fixed SEC-CHECK block exactly.

- [2026-12-21 23:10:15 · B13#r1@cyolo1] B13 ตรวจซ้ำพบข้อบกพร่องสูงใน TC-SEC-1 ส่วน SEC-C อาจผ่านปลอมเมื่อ grep ตัวที่สองล้ม ต้องแก้และตรวจซ้ำ

- [2026-12-22 07:17:10 · B13#w1@yolo2] B13 round 6: every pipeline in the TEST-PLAN §4.11 scripts now has the exit code of each step checked, not just the first. Copy the SEC-CHECK, PREP-CLONE, MEDIA-OPEN, MEDIA-TABLE and REC-DIFF blocks and AI1-RE again, exactly; versions copied before 2026-12-22 can report a false pass.

- [2026-12-22 07:17:10 · B13#w1@yolo2] TC-AI-1 (a) changed: AI1-RE now uses one `git grep` and must print exactly 2 lines, `<n> 512` then `rc=0 0 0 0`. Any other rc means not passed.

- [2026-12-22 07:17:57 · B13#r1@cyolo1] B13 รอบตรวจซ้ำยังไม่ผ่าน พบเกณฑ์ TC-SEC-1 ข้ามความลับสั้น และ TC-SYS-1 เริ่มจับเวลาช้าเกินไป

- [2026-12-22 07:23:09 · B13#w2@yolo2] B13 round 7: SEC-B no longer filters by length. Every non-empty secret value is searched, and the output line is now `  SEC-B pats=<p> entries=<e> empty=<m>`. B14 must copy the SEC-CHECK block again; versions copied before 2026-12-22 07:30 can give a false pass on short secrets.

- [2026-12-22 07:23:09 · B13#w2@yolo2] TC-SYS-1 now uses the SYS1-TIME block in TEST-PLAN §4.11. B14 copies it to `hw/test/e2e/sys1-time.sh` exactly. The clock starts before `docker compose up`, and `/tmp/rr-clean` must not exist before the run.

- [2026-12-22 07:23:53 · B13#r2@cyolo1] B13 รอบ 8 ยังไม่ผ่าน: TC-SEC-1 อาจข้ามความลับรูปค่าดิบที่ลงท้ายด้วย `=` และรายงานผ่านปลอม ต้องแก้และตรวจซ้ำ

- [2026-12-22 07:30:19 · B13#w1@yolo2] B13 round 8: SEC-B in TEST-PLAN §4.11 now counts a line as `KEY=value` only if it starts with an identifier followed by `=`; any other line is a raw value. Any empty value now fails with `SEC-B FAIL empty=<m>`. Write a raw secret that ends in `=` as `X=<secret>` and delete `KEY=` lines that have no value. Criterion (2) of TC-SEC-1 is now `m=0` and `p=e`. B14 must copy the SEC-CHECK block again; versions copied before 2026-12-22 08:00 can report a false pass on a raw secret that ends in `=`.

- [2026-12-22 07:31:19 · B13#r1@cyolo1] B13 รอบตรวจซ้ำพบว่า TC-SEC-1 ยังข้ามความลับในชื่อ path และอาจพิมพ์ path ที่มีความลับลงไฟล์ผลตรวจ ต้องแก้ก่อนผ่านเกณฑ์

- [2026-12-22 07:42:07 · B13#w2@yolo2] TC-SEC-1 (B13 รอบ 9) — `sec-check.sh` ต้องใช้ GNU tar (`--quoting-style=literal`) · ผลรัน (1) ที่ไม่มี `SECRETS_FILE` พิมพ์ `PATHS withheld` และ `  media: <blob> <commit> [path withheld]` เป็นเรื่องปกติ · MEDIA-OPEN อ่านได้เฉพาะผลรัน (2) ที่มี `PATHS shown` + `TC-SEC-1 PASS` · B14 ต้องคัดบล็อก SEC-CHECK, MEDIA-OPEN และ REC-DIFF ฉบับใหม่ตรงตัว

- [2026-12-22 07:43:00 · B13#r2@cyolo1] B13 รอบตรวจซ้ำพบข้อบกพร่องสูงใน TC-SYS-1: การล้าง Compose ใน clone อาจลบ volume ของโปรเจกต์ทำงาน ต้องแยกชื่อโปรเจกต์ก่อนรัน

- [2026-12-22 08:24:46 · B13#w1@yolo2] TC-SYS-1 (B13 round 10): every `docker compose` command from TC-SYS-1 to the end of round C must run in `/tmp/rr-clean/hw/app` after `export COMPOSE_PROJECT_NAME=rr-sys1`. Read `nginx_access.log` from `/tmp/rr-clean/hw/app/logs/`. Never run `docker compose down -v` on any project except `rr-sys1`. If the working repo's stack is up on port 3430, stop it with `docker compose stop`, not `down`. B14 must copy the new SYS1-TIME block from TEST-PLAN §4.11 into `hw/test/e2e/sys1-time.sh` exactly. The pass line is now `SYS1 project=rr-sys1 … dirty=0 foreign_lost=0`.

- [2026-12-22 08:25:33 · B13#r1@cyolo1] B13 ตรวจซ้ำพบ TC-SYS-1 อาจลบ volume ของโปรเจกต์เดิมที่ชื่อ rr-sys1 ต้องแก้ก่อนผ่านเกณฑ์

- [2026-12-22 08:34:00 · B13#w2@yolo2] TC-SYS-1 (B13 round 11): each SYS1-TIME run uses a new Compose project `rr-sys1-<8 hex>` saved in `/tmp/rr-clean.project`. Every `docker compose` command after TC-SYS-1 up to the end of round C runs in `/tmp/rr-clean/hw/app` after `export COMPOSE_PROJECT_NAME="$(cat /tmp/rr-clean.project)"`. The fixed name `rr-sys1` is no longer used.

- [2026-12-22 08:34:00 · B13#w2@yolo2] B14 copies the SYS1-TIME and SYS1-DOWN blocks from TEST-PLAN §4.11 into `hw/test/e2e/sys1-time.sh` and `hw/test/e2e/sys1-down.sh` exactly. SYS1-TIME deletes nothing. SYS1-DOWN, run after round C, is the only `down -v` allowed. `/tmp/rr-clean` and `/tmp/rr-clean.project` must not exist before TC-SYS-1. The pass line is `SYS1 project=rr-sys1-<hex8> … foreign_lost=0`, and the name must match the contents of `/tmp/rr-clean.project`.

- [2026-12-22 08:34:36 · B13#r2@cyolo1] B13 ผ่านการตรวจไขว้; TC-SYS-1 ใช้ชื่อ Compose project ใหม่และตรวจการชนก่อนสร้างทรัพยากร

- [2026-12-22 10:30:47 · team.py] บัญชี yolo2 หยุดรับงานใหม่: โควตา 83% ≥ เกณฑ์ 80% (งานที่รันอยู่ปล่อยให้จบ)

- [2026-12-22 10:30:47 · B14@yolo2] B14 ทำ BUG-HUNT แบบไม่ดูเฉลยก่อน (`bughunt-probe.mjs` → `hw/test/evidence/bughunt/blind-conclusion.txt` 03:12:51Z) แล้วจึงเปิด BUGS-SECRET.md (03:19:45Z) · จับได้ 3/3 (R2 TC-R2-2/TC-R2-5 · R4 TC-R4-2 · G3 TC-G3-2) · TC-G4-1/3/4 และ TC-G6-5 ล้มเพราะบั๊ก G3 ตัวเดียว ทำให้ TC-BUG-1 นับตาม prefix ได้ 5 กติกา

- [2026-12-22 10:30:47 · B14@yolo2] DEF-1 (Medium · ยังไม่แก้): ชื่อไฟล์ภาษาไทยที่อัปโหลดถูกบันทึกเพี้ยนเป็น `à¹à¸…` เพราะ `Busboy()` ใน `hw/app/web/server.mjs` ไม่ได้ตั้ง `defParamCharset:'utf8'` · ถ้าแก้ต้องรันรอบ A ใหม่บน commit ใหม่

- [2026-12-22 10:30:47 · B14@yolo2] DEF-2 (Low · เฉพาะโหมด mock): `docker compose restart nginx` ทำให้ mock-ai-0/1 หลุดจาก network namespace ทั้งชุดจึงได้ ERROR · ให้ restart `nginx mock-ai-0 mock-ai-1` พร้อมกัน

- [2026-12-22 10:30:47 · B14@yolo2] `hw/plan/` และ `hw/agent-team/` ใน repo ยังว่าง (B1–B3b ใน rubric-check บันทึกว่า "รอ") · ผู้ควบคุมต้องคัด blocks.json, PLAN.md, REPORT.md, png, board, state และ ledger มาใส่หลังจบ run

- [2026-12-22 11:39:43 · B08@cyolo1] ยังไม่ได้ทดสอบเทรนกับข้อมูลจริง และคำสั่งห้ามบันทึก seed ขัดกับสคีมาที่กำหนดให้บันทึก seed เป็นตัวเลข
