import { describe, expect, it } from 'vitest';
import { classifyFormFactor } from '@/platform/viewport';

describe('viewport — 安卓 / 平板 / 电脑设备形态判定', () => {
  it('安卓手机竖屏（含 360px 窄屏）识别为 phone', () => {
    expect(classifyFormFactor(360, 780, true)).toBe('phone');
    expect(classifyFormFactor(393, 851, true)).toBe('phone');
    expect(classifyFormFactor(412, 915, true)).toBe('phone');
  });

  it('安卓手机横屏识别为 phone-landscape（桌面时钟模式）', () => {
    expect(classifyFormFactor(844, 390, true)).toBe('phone-landscape');
    expect(classifyFormFactor(915, 412, true)).toBe('phone-landscape');
  });

  it('平板竖屏与平板横屏识别为 tablet', () => {
    expect(classifyFormFactor(800, 1280, true)).toBe('tablet');
    expect(classifyFormFactor(768, 1024, true)).toBe('tablet');
    expect(classifyFormFactor(1180, 820, true)).toBe('tablet');
  });

  it('电脑笔记本与宽屏精细指针识别为 desktop', () => {
    expect(classifyFormFactor(1280, 720, false)).toBe('desktop');
    expect(classifyFormFactor(1440, 900, false)).toBe('desktop');
    expect(classifyFormFactor(1920, 1080, false)).toBe('desktop');
  });
});
