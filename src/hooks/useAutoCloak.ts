import { useEffect, useState, useCallback } from 'react';

const FREDDY_TITLE = "Freddy's";
const CLASSROOM_TITLE = 'Home - Classroom';

const FREDDY_FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23090d16'/%3E%3Cpath d='M20 16h26v8H29v6h14v8H29v12h-9V16z' fill='%2306b6d4'/%3E%3C/svg%3E";

// Crisp SVG representation of the official Google Classroom chalkboard icon
const CLASSROOM_FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='10' fill='%23fbbc04'/%3E%3Crect x='6' y='10' width='52' height='44' rx='4' fill='%230f9d58'/%3E%3Ccircle cx='32' cy='26' r='5' fill='%23ffffff'/%3E%3Cpath d='M22 41c0-5 4.5-8 10-8s10 3 10 8v2H22v-2z' fill='%23ffffff'/%3E%3Crect x='38' y='46' width='12' height='4' rx='1' fill='%23fbbc04'/%3E%3C/svg%3E";

function setDocumentIdentity(cloaked: boolean): void {
  document.title = cloaked ? CLASSROOM_TITLE : FREDDY_TITLE;
  let link = document.getElementById('app-favicon') as HTMLLinkElement | null;
  if (!link) {
    link = document.querySelector("link[rel*='icon']") as HTMLLinkElement | null;
  }
  if (!link) {
    link = document.createElement('link');
    link.id = 'app-favicon';
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.type = 'image/svg+xml';
  link.href = cloaked ? CLASSROOM_FAVICON : FREDDY_FAVICON;
}

export function useAutoCloak() {
  const [autoCloakEnabled, setAutoCloakEnabled] = useState<boolean>(true);
  const [lockedCloak, setLockedCloak] = useState<boolean>(false);
  const [isCurrentlyCloaked, setIsCurrentlyCloaked] = useState<boolean>(false);

  const applyCloak = useCallback((shouldCloak: boolean) => {
    setIsCurrentlyCloaked(shouldCloak);
    setDocumentIdentity(shouldCloak);
  }, []);

  useEffect(() => {
    if (lockedCloak) {
      applyCloak(true);
      return;
    }

    const handleOffSite = () => {
      if (autoCloakEnabled) {
        applyCloak(true);
      }
    };

    const handleReturn = () => {
      if (!lockedCloak && !document.hidden) {
        applyCloak(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleOffSite();
      } else {
        handleReturn();
      }
    };

    // Sync initial state cleanly
    applyCloak(document.hidden && autoCloakEnabled);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleOffSite);
    window.addEventListener('focus', handleReturn);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleOffSite);
      window.removeEventListener('focus', handleReturn);
    };
  }, [autoCloakEnabled, lockedCloak, applyCloak]);

  const toggleLockCloak = useCallback(() => {
    setLockedCloak((prev) => {
      const next = !prev;
      applyCloak(next);
      return next;
    });
  }, [applyCloak]);

  const toggleAutoCloak = useCallback(() => {
    setAutoCloakEnabled((prev) => {
      const next = !prev;
      if (!next && !lockedCloak) {
        applyCloak(false);
      }
      return next;
    });
  }, [lockedCloak, applyCloak]);

  const launchAboutBlank = useCallback((): boolean => {
    try {
      const win = window.open('about:blank', '_blank');
      if (!win) {
        return false;
      }
      const doc = win.document;
      doc.open();
      doc.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${CLASSROOM_TITLE}</title>
    <link rel="icon" type="image/svg+xml" href="${CLASSROOM_FAVICON}" />
    <style>
      html, body, iframe { margin: 0; padding: 0; width: 100%; height: 100%; border: 0; overflow: hidden; background: #070a12; }
    </style>
  </head>
  <body>
    <iframe src="${window.location.href}" allowfullscreen allow="autoplay; fullscreen"></iframe>
  </body>
</html>`);
      doc.close();
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    autoCloakEnabled,
    lockedCloak,
    isCurrentlyCloaked,
    toggleLockCloak,
    toggleAutoCloak,
    launchAboutBlank,
  };
}
