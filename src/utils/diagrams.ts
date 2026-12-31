// A single file, so that the offline copy stays quick to download. It sets a global variable, as it is made for script
// tags, so it cannot be imported as a module.
import scriptUrl from '@mermaid-js/tiny/dist/mermaid.tiny.js?url';

type Mermaid = {
  initialize: (config: object) => void;
  render: (id: string, code: string) => Promise<{ svg: string }>;
};

export const DIAGRAM_LANGUAGE = 'mermaid';

export const SAMPLE_DIAGRAM = `flowchart LR
  A[Start] --> B{Ready?}
  B -- Yes --> C[Publish]
  B -- No --> D[Edit]
  D --> B`;

let loading: Promise<Mermaid> | null = null;

const load = () => {
  loading ??= new Promise<Mermaid>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.onload = () => resolve((window as unknown as { mermaid: Mermaid }).mermaid);
    script.onerror = () => {
      // Lets the next diagram try again.
      loading = null;
      script.remove();
      reject(new Error('The diagram tool could not be loaded'));
    };
    document.head.append(script);
  });
  return loading;
};

const getColors = (isDark: boolean) =>
  isDark
    ? {
        darkMode: true,
        background: '#111b19',
        primaryColor: '#1d3a35',
        primaryTextColor: '#e4ecea',
        primaryBorderColor: '#4db6ac',
        lineColor: '#9fb2ae',
        secondaryColor: '#22312e',
        tertiaryColor: '#182522',
      }
    : {
        background: '#ffffff',
        primaryColor: '#e0f2f1',
        primaryTextColor: '#14211e',
        primaryBorderColor: '#00796b',
        lineColor: '#566864',
        secondaryColor: '#f2f7f6',
        tertiaryColor: '#f2f7f6',
      };

let count = 0;
let last: Promise<unknown> = Promise.resolve();

/** Draws a diagram as an SVG. Fails with a message when the text is not a diagram. */
export const renderDiagram = (code: string, isDark: boolean): Promise<string> => {
  const draw = async () => {
    const mermaid = await load();
    mermaid.initialize({
      startOnLoad: false,
      // Text in a diagram stays text, and links in it cannot run anything.
      securityLevel: 'strict',
      suppressErrorRendering: true,
      htmlLabels: false,
      flowchart: { htmlLabels: false },
      theme: 'base',
      fontFamily: '"Urbanist Variable", sans-serif',
      themeVariables: getColors(isDark),
    });
    return (await mermaid.render(`diagram-${++count}`, code)).svg;
  };
  // One after another, because the colors are a setting of the whole tool.
  const result = last.then(draw);
  last = result.catch(() => undefined);
  return result;
};
