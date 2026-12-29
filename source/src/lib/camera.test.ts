import { describe, expect, it } from 'vitest';
import { mainCamera } from './camera';

const cams = (...labels: string[]) => labels.map((label) => ({ deviceId: label, label }));

describe('mainCamera', () => {
  it('takes the plain back camera on an iPhone, not the telephoto', () => {
    expect(mainCamera(cams('Back Telephoto Camera', 'Front Camera', 'Back Ultra Wide Camera', 'Back Camera', 'Back Triple Camera'))).toBe('Back Camera');
  });
  it('takes the lowest-numbered rear camera on Android', () => {
    expect(mainCamera(cams('camera2 2, facing back', 'camera2 1, facing front', 'camera2 0, facing back'))).toBe('camera2 0, facing back');
  });
  it('gives up quietly when the names say nothing', () => {
    expect(mainCamera(cams('USB video'))).toBeUndefined();
  });
});
