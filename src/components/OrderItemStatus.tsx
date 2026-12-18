import { formatDate, isPreorder } from "@/lib/format";

/** "Pre-ordered" until the release date passes, then a normal fulfilment status. */
export function OrderItemStatus({ releaseDate, orderedAt, now }: { releaseDate: Date | null; orderedAt: Date; now: Date }) {
  if (isPreorder(releaseDate, now)) {
    return (
      <span className="chip border-gold/50 text-gold" title={`Ships on ${formatDate(releaseDate!)}`}>
        Pre-ordered · ships {formatDate(releaseDate!)}
      </span>
    );
  }
  const days = (now.getTime() - new Date(orderedAt).getTime()) / 86_400_000;
  const label = days > 5 ? "Delivered" : days > 1 ? "Dispatched" : "Confirmed";
  return <span className="chip border-success/40 text-success">{label}</span>;
}
