import { useEffect, useRef } from 'react';

type EChartProps = {
  option: Record<string, unknown>;
  height?: number;
};

const ECHARTS_CDN = 'https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js';

const loadEChartsScript = (): Promise<void> => {
  if (window.echarts) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-echarts-cdn="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load ECharts')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = ECHARTS_CDN;
    script.async = true;
    script.dataset.echartsCdn = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load ECharts'));
    document.head.appendChild(script);
  });
};

export const EChart = ({ option, height = 320 }: EChartProps) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<any>(null);

  useEffect(() => {
    let mounted = true;

    const renderChart = async () => {
      try {
        await loadEChartsScript();
        if (!mounted || !chartRef.current || !window.echarts) return;

        if (!instanceRef.current) {
          instanceRef.current = window.echarts.init(chartRef.current);
        }

        instanceRef.current.setOption(option, true);
      } catch (error) {
        console.error(error);
      }
    };

    renderChart();

    const onResize = () => {
      instanceRef.current?.resize();
    };

    window.addEventListener('resize', onResize);

    return () => {
      mounted = false;
      window.removeEventListener('resize', onResize);
    };
  }, [option]);

  useEffect(() => {
    return () => {
      instanceRef.current?.dispose();
      instanceRef.current = null;
    };
  }, []);

  return <div ref={chartRef} style={{ width: '100%', height }} />;
};
