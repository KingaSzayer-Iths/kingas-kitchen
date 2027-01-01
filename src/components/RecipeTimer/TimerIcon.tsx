type IconName = 'timer' | 'reset' | 'play' | 'pause' | 'close' | 'check';

export default function TimerIcon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    timer: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6M12 2v3M18 5l2 2" /></>,
    reset: <><path d="M3 11a9 9 0 1 1 2.6 7.4M3 4v7h7" /></>,
    play: <path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none" />,
    pause: <><path d="M9 5v14M15 5v14" strokeWidth="3" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    check: <path d="m5 12 4 4 10-10" />,
  };
  return <svg aria-hidden="true" focusable="false" width="1em" height="1em" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
