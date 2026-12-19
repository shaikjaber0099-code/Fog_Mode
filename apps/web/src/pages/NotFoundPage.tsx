import { useNavigate } from 'react-router-dom';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <section className="fm-card mx-auto max-w-[520px] py-12 text-center">
      <div className="font-mono text-5xl font-bold" style={{ color: 'var(--info)' }}>
        404
      </div>
      <h1 className="fm-heading mt-2 text-2xl">This platform doesn&apos;t exist</h1>
      <p className="mx-auto mt-1 max-w-sm text-sm" style={{ color: 'var(--mute)' }}>
        Looks like you wandered past the end of the footbridge in the fog. Head back to the live
        departure board.
      </p>
      <button type="button" onClick={() => navigate('/')} className="fm-btn go mt-5">
        Back to Platform 1 (Live)
      </button>
    </section>
  );
}
