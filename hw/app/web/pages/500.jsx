// B06 · server error page: Thai message + build-stamp.
import StatusPage from '../components/StatusPage';

export default function ServerError() {
  return <StatusPage title="เกิดข้อผิดพลาด" message="ระบบขัดข้องชั่วคราว กรุณาลองใหม่" />;
}
