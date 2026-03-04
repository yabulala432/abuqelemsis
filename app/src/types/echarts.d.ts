declare global {
  interface Window {
    echarts?: {
      init: (dom: HTMLElement) => {
        setOption: (option: Record<string, unknown>, notMerge?: boolean) => void;
        resize: () => void;
        dispose: () => void;
      };
    };
  }
}

export {};
