// IN-K login: Google, through Firebase Authentication. Nothing loads until someone opens the join screen or has signed in before.
(() => {
  const c = window.INK_CONFIG; if (!c || !c.firebase || !c.firebase.apiKey) return;
  const base = document.currentScript.src.replace(/member\.js.*$/, ''), KEY = 'ink-member';
  const script = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('load ' + u)); }; document.head.append(s); });
  const remember = on => { try { on ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (e) {} };
  let ready = null, auth = null;
  const provider = () => { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({prompt:'select_account'}); return p; };
  const I = window.INK = {
    user:null, state:'idle', on:null,
    load() {
      return ready = ready || (async () => {
        I.state = 'loading'; if (!window.firebase) await script(base + 'lib/firebase-app-compat.js'); if (!firebase.auth) await script(base + 'lib/firebase-auth-compat.js');
        if (!firebase.apps.length) firebase.initializeApp(c.firebase); auth = firebase.auth(); if (c.emulator) auth.useEmulator(c.emulator, {disableWarnings:true});
        await new Promise(done => { auth.onAuthStateChanged(u => { I.user = u ? {name:u.displayName || '', email:u.email || ''} : null; remember(!!u); I.state = 'ready'; done(); if (I.on) I.on(); }); });
      })().catch(e => { ready = null; I.state = 'failed'; throw e; });
    },
    async signIn() { await I.load(); await auth.signInWithPopup(provider()); },
    async signOut() { await I.load(); await auth.signOut(); },
    // Deleting the account needs a fresh login, so Google may ask once more
    async leave() { await I.load(); const u = auth.currentUser; if (!u) return; try { await u.delete(); } catch (e) { if (e.code !== 'auth/requires-recent-login') throw e; await u.reauthenticateWithPopup(provider()); await u.delete(); } }
  };
  let before = false; try { before = localStorage.getItem(KEY) === '1'; } catch (e) {}
  if (before) addEventListener('load', () => I.load().catch(() => {}));
})();
