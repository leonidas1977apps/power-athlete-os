import { describe, expect, it, vi } from 'vitest';
import { emailDraft, reportBody, sendReport } from './bugReport';

describe('bug reports', () => {
  it('keeps to the limit and adds the details', () => {
    expect(reportBody('a'.repeat(1000), 'Build 1')).toBe(`${'a'.repeat(900)}\n\nBuild 1`);
  });

  it('opens a draft with no address in it', () => {
    expect(emailDraft('It broke & stopped')).toBe('mailto:?subject=APEX%20bug%20report&body=It%20broke%20%26%20stopped');
  });

  it('sends nothing without a key, and says when the service refuses', async () => {
    const send = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: false }) });
    vi.stubGlobal('fetch', send);
    expect(await sendReport('x', '')).toBe(false);
    expect(send).not.toHaveBeenCalled();
    await expect(sendReport('x', 'made-up')).rejects.toThrow('refused');
    vi.unstubAllGlobals();
  });
});
