// Mostra a mensagem de um ApiError (e os detalhes por campo, se houver).
export default function ErrorMessage({ error }) {
  if (!error) return null;
  return (
    <div className="alert alert-error" role="alert">
      <strong>{error.message}</strong>
      {Array.isArray(error.details) && error.details.length > 0 && (
        <ul>
          {error.details.map((d, i) => (
            <li key={i}>{d.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
