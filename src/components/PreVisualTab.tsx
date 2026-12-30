type Props = {
  // Optional values from your app: tile size in mm, columns, rows
  w?: number; h?: number; d?: number; c?: number; r?: number;
};

export default function PreVisualTab(props: Props) {
  const query = new URLSearchParams(
    Object.entries(props)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, String(v)])
  ).toString();

  return (
    <iframe
      title="LED wall pre-visual"
      src={`/led-wall-3d.html${query ? `?${query}` : ''}`}
      style={{ width: '100%', height: '80vh', minHeight: 600, border: 0 }}
    />
  );
}
