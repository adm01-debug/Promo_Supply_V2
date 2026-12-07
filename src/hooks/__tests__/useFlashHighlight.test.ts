import { renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFlashHighlight } from "../useFlashHighlight";

describe("useFlashHighlight", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("nao destaca o valor da primeira renderizacao", () => {
    const { result } = renderHook(() => useFlashHighlight(10));
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current).toBe("");
  });

  it("destaca por 1,5 s quando o valor muda", () => {
    const { result, rerender } = renderHook(({ v }) => useFlashHighlight(v), {
      initialProps: { v: 10 },
    });
    rerender({ v: 20 });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe("animate-flash-highlight");
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(result.current).toBe("");
  });

  it("nao fica preso quando o valor muda de novo durante o destaque", () => {
    const { result, rerender } = renderHook(({ v }) => useFlashHighlight(v), {
      initialProps: { v: 10 },
    });
    rerender({ v: 20 });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe("animate-flash-highlight");

    rerender({ v: 30 });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current).toBe("");
    expect(vi.getTimerCount()).toBe(0);
  });
});