export default function MensajeError({
  id,
  texto,
}: {
  id: string;
  texto?: string;
}) {
  if (!texto) return null;
  return (
    <p
      id={id}
      className="mt-2 text-[15px] leading-snug font-semibold text-[#B3261E]"
    >
      {texto}
    </p>
  )
}