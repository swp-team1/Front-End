/**
 * Ảnh tạm lấy thẳng từ Unsplash để duyệt giao diện. Khi nhóm chốt ảnh chính thức: đưa file vào
 * src/assets, đổi các dòng dưới đây, rồi đo lại tương phản của chữ nằm trên ảnh.
 */
const unsplash = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&q=75&auto=format&fit=crop`;

export const PHOTOS = {
  lifter: unsplash('1605296867304-46d5465a13f1', 2000),
  backSquat: unsplash('1574680096145-d05b474e2155', 1600),
  curl: unsplash('1581009146145-b5ef050c2e1e', 1600),
  squat: unsplash('1541534741688-6078c6bfb5c5', 1400),
  kettlebell: unsplash('1567013127542-490d757e51fc', 1200),
  battleRope: unsplash('1599058917212-d750089bc07e', 1200),
  yoga: unsplash('1518611012118-696072aa579a', 1200),
} as const;
