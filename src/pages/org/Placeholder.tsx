export default function Placeholder({ title }: { title: string }) {
  return (
    <div style={{ padding: 24 }}>
      <h2 style={{ margin: '0 0 8px 0', fontSize: 20 }}>{title}</h2>
      <p style={{ color: '#71717a', margin: 0 }}>Section coming soon.</p>
    </div>
  );
}
