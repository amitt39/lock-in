export default function TaskStatusMark({ done, className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {done ? (
        <path d="M3 14.5c3.2.5 6 1.6 6.8 5.2C11.6 12.3 17.5 4.5 21 3.8" />
      ) : (
        <path d="M3.5 4.7c7 1.7 12.5 6.1 17 14M20.3 5.2C13.7 10.4 9.1 21.1 5.2 21c-.8 0-1.4-.3-1.8-.8" />
      )}
    </svg>
  );
}
