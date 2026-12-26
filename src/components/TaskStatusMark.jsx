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
        <path d="M4.6 4.4C9.7 8.1 14.4 13.8 19.6 19.3M19.4 4.6C14.9 8.4 9.4 14.1 4.5 19.6" />
      )}
    </svg>
  );
}
