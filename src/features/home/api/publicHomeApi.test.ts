import { beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/shared/api/httpClient';
import { publicHomeApi } from '@/features/home/api/publicHomeApi';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

describe('publicHomeApi ở chế độ API thật', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('gọi endpoint công khai GET /api/v1/membership-packages, lọc gói đang mở bán và sắp xếp theo giá', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValue({
      data: {
        code: 200,
        message: 'Success',
        data: [
          {
            id: 2,
            name: 'Gói Quý Pro',
            description: '90 ngày',
            price: 1_750_000,
            durationDays: 90,
            sessionLimit: null,
            isActive: true,
          },
          {
            id: 3,
            name: 'Gói Ngưng Bán',
            description: 'Ẩn',
            price: 100_000,
            durationDays: 15,
            sessionLimit: 5,
            isActive: false,
          },
          {
            id: 1,
            name: 'Gói Tháng Cơ bản',
            description: '30 ngày',
            price: 650_000,
            durationDays: 30,
            sessionLimit: null,
            isActive: true,
          },
        ],
      },
    });

    const controller = new AbortController();
    const result = await publicHomeApi.listActivePackages(controller.signal);

    expect(getSpy).toHaveBeenCalledWith('/api/v1/membership-packages', {
      signal: controller.signal,
    });
    expect(result.map((p) => p.id)).toEqual([1, 2]);
  });
});
