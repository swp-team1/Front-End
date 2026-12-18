import { describe, expect, it } from 'vitest';
import { ApiClientError } from '@/shared/types/api';
import { localizeClassError } from '@/features/classes/classErrors';

describe('localizeClassError', () => {
  it('Việt hóa lỗi 409 khi xóa phòng hoặc lớp còn buổi học sắp tới', () => {
    expect(
      localizeClassError(
        new ApiClientError(409, 'Cannot delete room with upcoming scheduled sessions'),
        'fallback',
      ),
    ).toMatch(/Không thể xóa phòng tập vì vẫn còn buổi học sắp tới/);

    expect(
      localizeClassError(
        new ApiClientError(409, 'Room has upcoming sessions'),
        'fallback',
      ),
    ).toMatch(/Không thể xóa phòng tập vì vẫn còn buổi học sắp tới/);

    expect(
      localizeClassError(
        new ApiClientError(409, 'Cannot delete sport class with upcoming scheduled sessions'),
        'fallback',
      ),
    ).toMatch(/Không thể xóa lớp học vì vẫn còn buổi học sắp tới/);

    expect(
      localizeClassError(
        new ApiClientError(409, 'Class has future sessions'),
        'fallback',
      ),
    ).toMatch(/Không thể xóa lớp học vì vẫn còn buổi học sắp tới/);
  });

  it('Việt hóa lỗi 409 giảm sức chứa phòng/lớp và trùng tên từ BE', () => {
    expect(
      localizeClassError(
        new ApiClientError(
          409,
          'Cannot reduce room capacity to 10; upcoming session 42 has capacity 14',
        ),
        'fallback',
      ),
    ).toBe('Không thể giảm sức chứa phòng xuống 10 vì buổi học sắp tới #42 đang có sức chứa 14.');

    expect(
      localizeClassError(
        new ApiClientError(
          409,
          'Cannot reduce class capacity to 5; upcoming session 42 has 8 confirmed bookings',
        ),
        'fallback',
      ),
    ).toBe(
      'Không thể giảm sĩ số tối đa xuống 5 vì buổi học sắp tới #42 đã có 8 học viên đặt chỗ.',
    );

    expect(
      localizeClassError(new ApiClientError(409, 'Room with this name already exists'), 'fallback'),
    ).toBe('Tên phòng tập đã tồn tại trong hệ thống.');
  });
});
