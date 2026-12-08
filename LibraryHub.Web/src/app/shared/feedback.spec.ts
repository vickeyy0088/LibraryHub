import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmService } from './confirm';
import { ToastService } from './toast';

describe('ToastService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows a toast and removes it after the timeout', () => {
    const toast = TestBed.inject(ToastService);
    toast.success('Saved.');
    expect(toast.toasts().map((t) => t.text)).toEqual(['Saved.']);
    vi.advanceTimersByTime(4001);
    expect(toast.toasts()).toEqual([]);
  });

  it('dismisses a toast on demand', () => {
    const toast = TestBed.inject(ToastService);
    toast.error('Nope.');
    toast.dismiss(toast.toasts()[0].id);
    expect(toast.toasts()).toEqual([]);
  });
});

describe('ConfirmService', () => {
  it('runs the action only after accept', () => {
    const confirm = TestBed.inject(ConfirmService);
    const action = vi.fn();
    confirm.ask('Delete it?', action);
    expect(action).not.toHaveBeenCalled();
    confirm.accept();
    expect(action).toHaveBeenCalledOnce();
    expect(confirm.pending()).toBeNull();
  });

  it('does not run the action on cancel', () => {
    const confirm = TestBed.inject(ConfirmService);
    const action = vi.fn();
    confirm.ask('Delete it?', action);
    confirm.cancel();
    expect(action).not.toHaveBeenCalled();
    expect(confirm.pending()).toBeNull();
  });
});
