import { ApiClientError } from '@/shared/types/api';
import { serverMessage } from '@/shared/utils/serverMessage';

const CLASS_EXACT_ERRORS: Record<string, string> = {
  'Room with this name already exists': 'Tên phòng tập đã tồn tại trong hệ thống.',
  'Discipline with this name already exists': 'Tên bộ môn đã tồn tại trong hệ thống.',
  'Active discipline not found': 'Bộ môn được chọn không tồn tại hoặc đang tạm ngưng.',
};

/**
 * Việt hóa lỗi quản lý Bộ môn / Phòng tập / Lớp học (bao gồm 409 khi xóa phòng/lớp
 * còn buổi học sắp tới hoặc khi giảm sức chứa thấp hơn buổi học đã xếp).
 */
export function localizeClassError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    const msg = error.message;

    // BE RoomService.update: "Cannot reduce room capacity to X; upcoming session Y has capacity Z"
    const roomCap =
      /^Cannot reduce room capacity to (\d+);\s*upcoming session (\d+) has capacity (\d+)/i.exec(
        msg,
      );
    if (roomCap) {
      return `Không thể giảm sức chứa phòng xuống ${roomCap[1]} vì buổi học sắp tới #${roomCap[2]} đang có sức chứa ${roomCap[3]}.`;
    }

    // BE SportClassService.update: "Cannot reduce class capacity to X; upcoming session Y has Z confirmed bookings"
    const classCap =
      /^Cannot reduce class capacity to (\d+);\s*upcoming session (\d+) has (\d+) confirmed bookings?/i.exec(
        msg,
      );
    if (classCap) {
      return `Không thể giảm sĩ số tối đa xuống ${classCap[1]} vì buổi học sắp tới #${classCap[2]} đã có ${classCap[3]} học viên đặt chỗ.`;
    }

    // Lỗi 409 khi xóa / tạm ngưng phòng tập còn buổi học sắp tới
    if (
      /cannot (delete|remove|deactivate).*room.*(upcoming|future|scheduled|active).*session|room.*has.*(upcoming|future|scheduled).*session/i.test(
        msg,
      )
    ) {
      return 'Không thể xóa phòng tập vì vẫn còn buổi học sắp tới. Vui lòng hủy hoặc chuyển phòng cho các buổi đó ở trang Lịch học trước.';
    }

    // Lỗi 409 khi xóa / tạm ngưng lớp học còn buổi học sắp tới
    if (
      /cannot (delete|remove|deactivate).*(sport\s*)?class.*(upcoming|future|scheduled|active).*session|(sport\s*)?class.*has.*(upcoming|future|scheduled).*session/i.test(
        msg,
      )
    ) {
      return 'Không thể xóa lớp học vì vẫn còn buổi học sắp tới. Vui lòng hủy các buổi đó ở trang Lịch học trước.';
    }

    // Lỗi 409 khi xóa bộ môn còn lớp học liên kết
    if (
      /cannot (delete|remove|deactivate).*discipline.*class|discipline.*has.*(active|existing|linked).*class/i.test(
        msg,
      )
    ) {
      return 'Không thể xóa bộ môn vì vẫn còn lớp học thuộc bộ môn này.';
    }

    return serverMessage(error, CLASS_EXACT_ERRORS, fallback);
  }
  return serverMessage(error, CLASS_EXACT_ERRORS, fallback);
}
