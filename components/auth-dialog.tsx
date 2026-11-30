"use client";

export function AuthLink({ children }: { children: string }) {
  return <a className="text-button" href="/login" onClick={(event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const dialog = document.getElementById("auth-dialog");
    if (!(dialog instanceof HTMLDialogElement)) return;
    dialog.showModal();
    event.preventDefault();
  }}>{children}</a>;
}

export function AuthDialog() {
  return (
    <dialog id="auth-dialog" className="auth-dialog" aria-labelledby="auth-title">
      <form method="dialog"><button className="ghost auth-close" aria-label="Close">Close</button></form>
      <h2 id="auth-title" className="auth-title"><img src="/lsw/pacifier.svg" alt="" width={28} height={28} />Log in</h2>
      <a className="discord-button" href="/auth/discord/start">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.27 5.33A17.4 17.4 0 0 0 15.1 4l-.4.72a16.1 16.1 0 0 1 4.06 1.22 16.4 16.4 0 0 0-13.52 0A16 16 0 0 1 9.3 4.72L8.9 4a17.4 17.4 0 0 0-4.17 1.33C1.96 9.02 1.3 12.58 1.63 16.08A17.6 17.6 0 0 0 7 18.62l.62-1.02a11.5 11.5 0 0 1-1.64-.78l.4-.3c3.16 1.46 6.58 1.46 9.7 0l.4.3c-.52.32-1.07.58-1.64.78l.62 1.02a17.6 17.6 0 0 0 5.37-2.54c.4-4.12-.67-7.65-2.56-10.75M8.5 14.2c-.95 0-1.73-.86-1.73-1.92s.76-1.92 1.73-1.92 1.75.87 1.73 1.92-.76 1.92-1.73 1.92m6.98 0c-.95 0-1.73-.86-1.73-1.92s.76-1.92 1.73-1.92 1.75.87 1.73 1.92-.76 1.92-1.73 1.92"/></svg>
        Sign in with Discord
      </a>
    </dialog>
  );
}
