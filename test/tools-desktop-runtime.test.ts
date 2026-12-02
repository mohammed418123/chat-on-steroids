import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Capabilities } from '../src/shared/types.js';

const desktop = vi.hoisted(() => {
  class TestComputerError extends Error {}
  return {
    ComputerError: TestComputerError,
    activeWindow: vi.fn(),
    findUi: vi.fn(),
    getWindowState: vi.fn(),
    listWindows: vi.fn(),
    screenshot: vi.fn(),
    waitForWindow: vi.fn(),
    actAndCapture: vi.fn()
  };
});

vi.mock('../src/main/computer/index.js', () => ({
  ComputerError: desktop.ComputerError,
  DEFAULT_SCREENSHOT_WIDTH: 1280,
  MAX_SCREENSHOT_WIDTH: 2560,
  actAndCapture: desktop.actAndCapture,
  activeWindow: desktop.activeWindow,
  findUi: desktop.findUi,
  getWindowState: desktop.getWindowState,
  listWindows: desktop.listWindows,
  screenshot: desktop.screenshot,
  waitForWindow: desktop.waitForWindow
}));

import { registerMacOSDesktopTools as registerDesktopTools } from '../src/main/mcp/tools-desktop-macos.js';

function caps(over: Partial<Capabilities>): Capabilities {
  return {
    browse: false,
    search: false,
    read: false,
    metadata: false,
    create: false,
    edit: false,
    move: false,
    deleteFile: false,
    command: false,
    screen: false,
    control: false,
    clipboardRead: false,
    clipboardWrite: false,
    ...over
  };
}

function desktopSurface(over: Partial<Capabilities> = {}, privacyScreenshots = false) {
  const registered = new Map<string, { config: any; handler: (input: any) => Promise<any> }>();
  const liveCaps = caps({ screen: true, ...over });
  registerDesktopTools({
    ctx: { privacyScreenshots },
    caps: liveCaps,
    exposedCaps: liveCaps,
    sessionToolsLive: false,
    sessionToolsExposed: false,
    agentToolsLive: false,
    agentToolsExposed: false,
    findExposed: false,
    register(name: string, config: any, handler: (input: any) => Promise<any>) {
      registered.set(name, { config, handler });
    },
    guarded: async (_cap: string, _name: string, fn: () => Promise<any>) => fn(),
    featureDisabled: vi.fn(),
    registered: () => [...registered.keys()]
  } as never);
  return registered;
}

describe('Desktop computer browser chords', () => {
  // 2026-09-02: the prime tested its game in a tab beside its own ChatGPT chats, closed its
  // chat with ctrl+w mid-turn, and later walked the worker chats with ctrl+tab.
  const screen = { x: 0, y: 0, width: 1920, height: 1080 };
  const chrome = { id: 41, title: 'Build GTA Web Game - Google Chrome', process: 'chrome', ...screen, state: 'foreground' };
  const notepad = { ...chrome, id: 42, title: 'notes.txt - Notepad', process: 'notepad' };
  const acted = { completedCount: 1, routes: ['helper'], cursor: null, clipboard: [], screenshot: null, verification: null };

  it('refuses a tab or window chord aimed at the browser in front', async () => {
    desktop.actAndCapture.mockClear();
    desktop.activeWindow.mockResolvedValueOnce({ window: chrome, screen });
    const computer = desktopSurface({ control: true }).get('computer')!;

    const result = await computer.handler({ actions: [{ type: 'keypress', keys: ['ctrl', 'w'] }] });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('BROWSER_TAB_CHORD: ctrl+w');
    expect(result.content[0].text).toContain('Build GTA Web Game - Google Chrome');
    expect(desktop.actAndCapture).not.toHaveBeenCalled();
  });

  it('judges the chord by the window the batch focuses first', async () => {
    desktop.actAndCapture.mockClear();
    desktop.listWindows.mockResolvedValueOnce({ windows: [notepad, chrome], screen });
    const computer = desktopSurface({ control: true }).get('computer')!;

    const result = await computer.handler({
      actions: [{ type: 'focus', window: 41 }, { type: 'keypress', keys: ['ctrl', 'shift', 'tab'] }]
    });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('BROWSER_TAB_CHORD: ctrl+shift+tab');
    expect(desktop.actAndCapture).not.toHaveBeenCalled();
  });

  it('lets the same chord through to a window that is not a browser', async () => {
    desktop.actAndCapture.mockClear();
    desktop.activeWindow.mockResolvedValueOnce({ window: notepad, screen });
    desktop.actAndCapture.mockResolvedValueOnce(acted);
    const computer = desktopSurface({ control: true }).get('computer')!;

    const result = await computer.handler({ actions: [{ type: 'keypress', keys: ['ctrl', 'w'] }] });
    expect(result.isError).toBeFalsy();
    expect(desktop.actAndCapture).toHaveBeenCalledTimes(1);
  });

  it('never asks about the window for an ordinary key', async () => {
    desktop.actAndCapture.mockClear();
    desktop.activeWindow.mockClear();
    desktop.actAndCapture.mockResolvedValueOnce(acted);
    const computer = desktopSurface({ control: true }).get('computer')!;

    const result = await computer.handler({ actions: [{ type: 'keypress', keys: ['ctrl', 'r'] }] });
    expect(result.isError).toBeFalsy();
    expect(desktop.activeWindow).not.toHaveBeenCalled();
  });
});

describe('Desktop observe runtime contract', () => {
  beforeEach(() => vi.clearAllMocks());

  it('rejects explicit window ids where the documented mode cannot use them', () => {
    const observe = desktopSurface().get('observe')!;
    expect(observe.config.inputSchema.safeParse({ what: 'active', window: 123 }).success).toBe(false);
    expect(observe.config.inputSchema.safeParse({ wait_for: 'installer', window: 123 }).success).toBe(false);
  });

  it('does not disguise a helper failure as an empty foreground', async () => {
    desktop.getWindowState.mockRejectedValueOnce(new desktop.ComputerError('HELPER_ERROR: helper exploded'));
    const observe = desktopSurface().get('observe')!;

    await expect(observe.handler({})).rejects.toThrow(/HELPER_ERROR: helper exploded/);
    expect(desktop.screenshot).not.toHaveBeenCalled();
  });

  it('still falls back to the monitor for the actual no-foreground state', async () => {
    desktop.getWindowState.mockRejectedValueOnce(
      new desktop.ComputerError('WINDOW_NOT_FOUND: no matching visible window is available')
    );
    desktop.screenshot.mockResolvedValueOnce({
      data: 'png',
      frameId: 7,
      width: 320,
      height: 200,
      region: { x: 0, y: 0, width: 320, height: 200 },
      scale: 1,
      focused: null
    });
    const observe = desktopSurface().get('observe')!;

    const result = await observe.handler({});
    expect(result.content[0].text).toContain('No foreground window');
    expect(result.content[0].text).toContain('frameId 7');
  });

  it('rejects a screenshot whose real control text pushes the combined MCP result over budget', async () => {
    const largeField = 'x'.repeat(4096);
    desktop.getWindowState.mockResolvedValueOnce({
      window: { id: 9, process: 'Target', state: 'foreground', title: 'Budget', x: 0, y: 0, width: 640, height: 480 },
      snapshotId: 3,
      screenshot: {
        data: 'A'.repeat(7_600_000),
        frameId: 11,
        width: 640,
        height: 480,
        region: { x: 0, y: 0, width: 640, height: 480 },
        scale: 1,
        focused: true,
        captureMode: 'window',
        windowId: 9
      },
      elements: Array.from({ length: 100 }, (_, index) => ({
        ref: `g1_s3_e${index + 1}`,
        name: largeField,
        role: 'Button',
        automationId: largeField,
        enabled: true,
        offscreen: false,
        bounds: { x: 0, y: 0, width: 20, height: 20 },
        imageBounds: { x: 0, y: 0, width: 20, height: 20 },
        imageCenter: { x: 10, y: 10 }
      })),
      uiUnavailable: null
    });
    const observe = desktopSurface().get('observe')!;

    await expect(
      observe.handler({ what: 'window', window: 9, max_elements: 100 })
    ).rejects.toThrow(/DESKTOP_RESULT_TOO_LARGE.*smaller max_width or max_elements/);
  });
  it('honors active-window-only privacy when a full-desktop observation is requested', async () => {
    const virtualDesktop = { x: -1920, y: 0, width: 3840, height: 1080 };
    const active = { id: 41, title: 'Inventory', process: 'erp', x: -1920, y: 0, width: 1920, height: 1080, state: 'foreground' };
    desktop.listWindows.mockResolvedValueOnce({ windows: [active], screen: virtualDesktop });
    desktop.activeWindow.mockResolvedValueOnce({ window: active, screen: virtualDesktop });
    desktop.screenshot.mockResolvedValueOnce({
      data: 'png', frameId: 24, width: 640, height: 360,
      region: { x: -1920, y: 0, width: 1920, height: 1080 }, scale: 1 / 3,
      focused: true, captureMode: 'window', windowId: 41
    });
    const observe = desktopSurface({}, true).get('observe')!;
    const result = await observe.handler({ what: 'desktop' });
    expect(desktop.activeWindow).toHaveBeenCalledOnce();
    expect(desktop.screenshot).toHaveBeenCalledWith(expect.objectContaining({ window: 41 }));
    expect(result.content[0].text).toContain('active-window-only privacy setting');
    expect(result.content.some((item: { type?: string }) => item.type === 'image')).toBe(true);
  });

  it('captures the full virtual desktop across monitors and returns a frame for coordinate input', async () => {
    const virtualDesktop = { x: -1920, y: 0, width: 3840, height: 1080 };
    desktop.listWindows.mockResolvedValueOnce({
      windows: [
        { id: 41, title: 'Inventory - ERP', process: 'erp', x: -1920, y: 0, width: 1920, height: 1080, state: 'foreground' },
        { id: 42, title: 'Notes', process: 'notepad', x: 0, y: 0, width: 960, height: 720, state: 'open' }
      ],
      screen: virtualDesktop
    });
    desktop.screenshot.mockResolvedValueOnce({
      data: 'png',
      frameId: 23,
      width: 1280,
      height: 360,
      region: virtualDesktop,
      scale: 1 / 3,
      focused: null,
      captureMode: 'screen',
      windowId: null
    });
    const observe = desktopSurface().get('observe')!;
    const result = await observe.handler({ what: 'desktop', max_width: 1280 });
    expect(desktop.listWindows).toHaveBeenCalledOnce();
    expect(desktop.screenshot).toHaveBeenCalledWith({ full: true, maxWidth: 1280 });
    expect(result.content[0].text).toContain('Desktop (all displays) 3840x1080');
    expect(result.content[0].text).toContain('frameId 23');
    expect(result.content.some((item: { type?: string }) => item.type === 'image')).toBe(true);

    desktop.actAndCapture.mockResolvedValueOnce({
      completedCount: 1, routes: ['sendinput'], cursor: null, clipboard: [], screenshot: null, verification: null
    });
    const computer = desktopSurface({ control: true }).get('computer')!;
    const action = await computer.handler({ actions: [{ type: 'click', x: 80, y: 40 }], frameId: 23 });
    expect(action.isError).toBeFalsy();
    expect(desktop.actAndCapture).toHaveBeenCalledWith(
      [expect.objectContaining({ type: 'click', x: 80, y: 40 })],
      expect.objectContaining({ frameId: 23 })
    );
  });


});
