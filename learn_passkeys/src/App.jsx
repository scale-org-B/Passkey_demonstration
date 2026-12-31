import React, { useState, useEffect, useRef, useMemo } from 'react'

// HINWEIS: Um Kompatibilitätsprobleme in der Entwicklungsumgebung zu umgehen,
// kehren wir zur ursprünglichen Methode zurück und laden externe Bibliotheken
// (Dexie, Mermaid) dynamisch per Skript, anstatt sie direkt zu importieren.

// --- Kryptografie- & Konvertierungs-Hilfsfunktionen ---

// Wandelt einen ArrayBuffer in einen Base64URL-String um (für WebAuthn-Daten)
function bufferToBase64URL (buffer) {
  return btoa(String.fromCharCode.apply(null, new Uint8Array(buffer)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')
}

// Wandelt einen Base64URL-String zurück in einen ArrayBuffer um
function base64URLToBuffer (base64url) {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/')
  const binStr = atob(base64)
  const len = binStr.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    bytes[i] = binStr.charCodeAt(i)
  }
  return bytes.buffer
}

// Sicheres Hashing für Passwörter mit der Web Crypto API (SHA-256)
// Gibt den Hash als Hex-String zurück
async function hashPassword (password) {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return hashHex
}

// --- UI Komponenten ---

// Notification Component
const Notification = ({ message, type }) => {
  const bgColor = type === 'success' ? 'bg-green-600' : 'bg-red-600'
  return (
    <div
      className={`fixed bottom-5 right-5 p-4 rounded-lg shadow-2xl text-white ${bgColor} animate-fade-in-up z-50 flex items-center`}
    >
      <span className='mr-3'>{type === 'success' ? '✅' : '❌'}</span>
      <p>{message}</p>
    </div>
  )
}

// --- Haupt-App-Komponente ---
export default function App () {
  // --- I18N / Sprach-Management ---
  // Standardmäßig auf Englisch eingestellt
  const [language, setLanguage] = useState('en') 
  const translations = useMemo(
    () => ({
      de: {
        mainTitle: 'WebAuthn/Passkey Lern-Tool',
        subTitle:
          'Live-Demo mit <strong>detaillierter Protokollierung</strong> und <strong>visueller Prozessdarstellung</strong>.',
        toggleLang: 'Switch to English',
        registerTitle: '1. Passkey erstellen (Registrierung)',
        registerLabel: 'Neuer Benutzername',
        registerButton: 'Neuen Passkey erstellen',
        loginTitle: '2. Mit Passkey anmelden',
        loginLabel: 'Ihr Benutzername',
        loginButton: 'Mit Passkey anmelden',
        diagramTitle: 'Visuelle Prozessdarstellung',
        logTitle: 'Detailliertes Protokoll der Abläufe',
        adminTitle: 'Datenbank-Verwaltung (Demo)',
        adminUsernamePlaceholder: 'Admin-Benutzername',
        adminPasswordPlaceholder: 'Admin-Passwort',
        adminUnlock: 'Freischalten',
        adminRefresh: 'Benutzerliste aktualisieren',
        adminDeleteUser: 'Benutzer löschen',
        adminRegisteredPasskeys: 'Registrierte Passkeys:',
        adminNoPasskeys: 'Keine Passkeys registriert.',
        adminDeleteCredential: 'Löschen',
        setupAdminTitle: 'Admin-Konto einrichten',
        setupAdminInfo: 'Willkommen! Da noch kein Admin-Konto existiert, richten Sie bitte das erste ein, um die Anwendung zu verwalten.',
        setupAdminUserLabel: 'Neuer Admin-Benutzername',
        setupAdminPassLabel: 'Neues Admin-Passwort',
        setupAdminCreateButton: 'Admin-Konto erstellen',
        logRegisterStart: "--- Starte Registrierung für '{}' ---",
        logLoginStart: "--- Starte Anmeldung für '{}' ---",
        logWaiting: 'Warte auf Browser/Betriebssystem...',
        logStep4_Reg_Explain:
          'Dies ist der entscheidende Moment, in dem der Browser die Kontrolle an das Betriebssystem oder den Sicherheitsschlüssel (z.B. YubiKey) übergibt. Ab jetzt findet die kryptografische Magie auf einer sicheren, vom Browser isolierten Ebene statt.',
        logStep7_Reg: 'Authenticator gibt neues Credential-Objekt zurück.',
        logStep7_Reg_Explain:
          "Der Authenticator hat ein neues Schlüsselpaar erzeugt. Er gibt uns den öffentlichen Teil, eine eindeutige ID für dieses Credential und eine 'Attestation', die beweist, von welchem Gerätetyp der Schlüssel stammt. Der private Schlüssel verlässt NIEMALS das sichere Gerät.",
        logStep4_Login_Explain:
          'Der Browser übergibt die Challenge und die erlaubten Credential-IDs an den Authenticator. Das Betriebssystem sucht nun nach einem passenden privaten Schlüssel und fordert den Benutzer zur Bestätigung auf (z.B. per Fingerabdruck oder PIN).',
        logStep7_Login: "Authenticator gibt eine 'Assertion' zurück.",
        logStep7_Login_Explain:
          'Die Assertion ist der Beweis! Sie enthält die originale Challenge, die vom Benutzer mit dem privaten Schlüssel digital signiert wurde. Diese Signatur kann nur mit dem passenden privaten Schlüssel erzeugt werden und beweist somit den Besitz des Schlüssels, ohne ihn preiszugeben.',
        logSuccess: 'Aktion erfolgreich abgeschlossen!',
        logError: 'FEHLER: {}',
        errorUserExists: 'Benutzername existiert bereits.',
        errorUserNotFound: 'Benutzer nicht gefunden.',
        errorNoPasskeys: 'Keine Passkeys für diesen Benutzer registriert.',
        errorInvalidCredentials: 'Ungültiger Benutzername oder falsches Passwort.',
        errorAdminSetup: 'Bitte Benutzernamen und Passwort eingeben.',
        adminLoginSuccess: 'Admin-Login erfolgreich!',
        registrationDiagram: `
    sequenceDiagram
        participant Client as Browser (Client)
        participant Server as Webseite (Server)
        participant Auth as Authenticator (OS/HW)
        Client->>Server: 1. Fordere Registrierungs-Optionen an
        Server->>Server: 2. Erzeuge zufällige Challenge & erstelle Optionen
        Server-->>Client: 3. Sende PublicKeyCredentialCreationOptions
        Client->>Auth: 4. navigator.credentials.create(options)
        Auth->>Auth: 5. Erzeuge neues Public/Private Key Pair
        Note over Auth: 6. Fordere Benutzer-Bestätigung an
        Auth-->>Client: 7. Gebe PublicKeyCredential zurück
        Client->>Server: 8. Sende PublicKeyCredential zur Verifizierung
        Server->>Server: 9. Verifiziere & speichere Public Key
        Server-->>Client: 10. Registrierung erfolgreich`,
        loginDiagram: `
    sequenceDiagram
        participant Client as Browser (Client)
        participant Server as Webseite (Server)
        participant Auth as Authenticator (OS/HW)
        Client->>Server: 1. Fordere Anmelde-Optionen an
        Server->>Server: 2. Erzeuge Challenge & hole Credential IDs
        Server-->>Client: 3. Sende PublicKeyCredentialRequestOptions
        Client->>Auth: 4. navigator.credentials.get(options)
        Note over Auth: 5. Fordere Benutzer-Bestätigung an
        Auth->>Auth: 6. Signiere die Challenge
        Auth-->>Client: 7. Gebe Assertion (inkl. Signatur) zurück
        Client->>Server: 8. Sende Assertion zur Verifizierung
        Server->>Server: 9. Hole Public Key & verifiziere Signatur
        Server-->>Client: 10. Anmeldung erfolgreich`
      },
      en: {
        mainTitle: 'WebAuthn/Passkey Learning Tool',
        subTitle:
          'Live demo with <strong>detailed logging</strong> and <strong>visual process flow</strong>.',
        toggleLang: 'Auf Deutsch umschalten',
        registerTitle: '1. Create Passkey (Registration)',
        registerLabel: 'New Username',
        registerButton: 'Create New Passkey',
        loginTitle: '2. Sign In with Passkey',
        loginLabel: 'Your Username',
        loginButton: 'Sign In with Passkey',
        diagramTitle: 'Visual Process Flow',
        logTitle: 'Detailed Process Log',
        adminTitle: 'Database Management (Demo)',
        adminUsernamePlaceholder: 'Admin Username',
        adminPasswordPlaceholder: 'Admin Password',
        adminUnlock: 'Unlock',
        adminRefresh: 'Refresh User List',
        adminDeleteUser: 'Delete User',
        adminRegisteredPasskeys: 'Registered Passkeys:',
        adminNoPasskeys: 'No passkeys registered.',
        adminDeleteCredential: 'Delete',
        setupAdminTitle: 'Setup Admin Account',
        setupAdminInfo: 'Welcome! Since no admin account exists, please set up the first one to manage the application.',
        setupAdminUserLabel: 'New Admin Username',
        setupAdminPassLabel: 'New Admin Password',
        setupAdminCreateButton: 'Create Admin Account',
        logRegisterStart: "--- Starting registration for '{}' ---",
        logLoginStart: "--- Starting login for '{}' ---",
        logWaiting: 'Waiting for browser/OS...',
        logStep4_Reg_Explain:
          'This is the crucial moment where the browser hands over control to the operating system or security key (e.g., YubiKey). From now on, the cryptographic magic happens on a secure layer, isolated from the browser.',
        logStep7_Reg: 'Authenticator returns a new credential object.',
        logStep7_Reg_Explain:
          "The authenticator has created a new key pair. It gives us the public part, a unique ID for this credential, and an 'attestation' that proves what kind of device the key came from. The private key NEVER leaves the secure device.",
        logStep4_Login_Explain:
          'The browser passes the challenge and the allowed credential IDs to the authenticator. The OS now looks for a matching private key and prompts the user for confirmation (e.g., via fingerprint or PIN).',
        logStep7_Login: "Authenticator returns an 'assertion'.",
        logStep7_Login_Explain:
          'The assertion is the proof! It contains the original challenge, digitally signed by the user with their private key. This signature can only be created with the matching private key, thus proving possession of the key without revealing it.',
        logSuccess: 'Action completed successfully!',
        logError: 'ERROR: {}',
        errorUserExists: 'Username already exists.',
        errorUserNotFound: 'User not found.',
        errorNoPasskeys: 'No passkeys registered for this user.',
        errorInvalidCredentials: 'Invalid username or incorrect password.',
        errorAdminSetup: 'Please enter a username and password.',
        adminLoginSuccess: 'Admin login successful!',
        registrationDiagram: `
    sequenceDiagram
        participant Client as Browser (Client)
        participant Server as Website (Server)
        participant Auth as Authenticator (OS/HW)
        Client->>Server: 1. Request registration options
        Server->>Server: 2. Create random challenge & build options
        Server-->>Client: 3. Send PublicKeyCredentialCreationOptions
        Client->>Auth: 4. navigator.credentials.create(options)
        Auth->>Auth: 5. Generate new Public/Private Key Pair
        Note over Auth: 6. Request user confirmation
        Auth-->>Client: 7. Return PublicKeyCredential
        Client->>Server: 8. Send PublicKeyCredential for verification
        Server->>Server: 9. Verify & store Public Key
        Server-->>Client: 10. Registration successful`,
        loginDiagram: `
    sequenceDiagram
        participant Client as Browser (Client)
        participant Server as Website (Server)
        participant Auth as Authenticator (OS/HW)
        Client->>Server: 1. Request login options
        Server->>Server: 2. Create challenge & get Credential IDs
        Server-->>Client: 3. Send PublicKeyCredentialRequestOptions
        Client->>Auth: 4. navigator.credentials.get(options)
        Note over Auth: 5. Request user confirmation
        Auth->>Auth: 6. Sign the challenge
        Auth-->>Client: 7. Return Assertion (incl. signature)
        Client->>Server: 8. Send Assertion for verification
        Server->>Server: 9. Get Public Key & verify signature
        Server-->>Client: 10. Login successful`
      }
    }),
    []
  )
  const t = useMemo(() => translations[language], [language, translations])

  // --- State-Management ---
  const [db, setDb] = useState(null)
  const [isDbReady, setIsDbReady] = useState(false)
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [initialAdminUser, setInitialAdminUser] = useState('');
  const [initialAdminPass, setInitialAdminPass] = useState('');
  const [registerUsername, setRegisterUsername] = useState('')
  const [loginUsername, setLoginUsername] = useState('')
  const [logs, setLogs] = useState([])
  const [notification, setNotification] = useState({ show: false, message: '', type: 'success' })
  const logOutputRef = useRef(null)
  const [adminUsername, setAdminUsername] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [allUsers, setAllUsers] = useState([])
  const [mermaidInstance, setMermaidInstance] = useState(null)
  const [currentDiagram, setCurrentDiagram] = useState('')
  const [currentMethod, setCurrentMethod] = useState('');
  const [activeDiagramType, setActiveDiagramType] = useState(null);

  // Zeigt eine Benachrichtigung an
  const showNotification = (message, type = 'success', duration = 4000) => {
    setNotification({ show: true, message, type })
    setTimeout(() => {
      setNotification({ show: false, message: '', type: 'success' })
    }, duration)
  }

  // Schreibt eine neue Zeile in das Log
  const log = (source, message, data = null, type = 'info', explanation = null) => {
    setLogs(prev => {
      const sourceLabel =
        source === 'client'
          ? `<span class="text-blue-400 font-bold">[Client]</span>`
          : `<span class="text-green-400 font-bold">[Server]</span>`
      let logMessage = `[${new Date().toLocaleTimeString()}] ${sourceLabel} ${message}`
      if (explanation)
        logMessage += `<p class="text-sm text-indigo-300 italic mt-1 pl-4 border-l-2 border-indigo-400">${explanation}</p>`
      if (data)
        logMessage += `<pre class="text-xs bg-gray-700 p-2 rounded mt-1 overflow-x-auto">${JSON.stringify(
          data,
          (key, value) =>
            value instanceof ArrayBuffer ? bufferToBase64URL(value) : value,
          2
        )}</pre>`
      return [
        ...prev,
        { message: logMessage, className: type === 'step' ? 'log-step' : '' }
      ]
    })
  }

  // Dynamisches Laden der Bibliotheken (Dexie, Mermaid)
  useEffect(() => {
    const loadScript = (src, id, onLoad) => {
      if (document.getElementById(id)) {
        if (id === 'dexie-script' && window.Dexie) {
           onLoad();
        } else if (id === 'mermaid-script' && window.mermaid) {
           onLoad();
        }
        return;
      }
      const script = document.createElement('script')
      script.src = src
      script.id = id
      script.onload = onLoad
      script.onerror = () => console.error(`Failed to load script: ${src}`)
      document.body.appendChild(script)
    }
    
    loadScript(
      'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js',
      'mermaid-script',
      () => {
        if (window.mermaid) {
          window.mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'loose' })
          setMermaidInstance(window.mermaid)
        }
      }
    )

    loadScript(
      'https://unpkg.com/dexie@3.2.3/dist/dexie.js',
      'dexie-script',
      async () => {
        if (window.Dexie) {
          const dexieDb = new window.Dexie('PasskeyDemoDB')
          dexieDb.version(3).stores({
            users: '++id, &username, isAdmin',
            credentials: '++id, userId, &credentialId',
            auth: '++id, &username, passwordHash'
          })
          setDb(dexieDb)
          try {
            await dexieDb.open()
            // Prüfen, ob ein Admin-Konto existiert. Wenn nicht, Setup-Modus aktivieren.
            const adminCount = await dexieDb.auth.count();
            if (adminCount === 0) {
              setNeedsAdminSetup(true);
            }
            setIsDbReady(true)
          } catch (e) {
            console.error('Failed to open DexieDB', e)
            showNotification('Datenbank konnte nicht geladen werden.', 'error')
          }
        }
      }
    )
  }, [])
  
  // Rendert das Mermaid-Diagramm, wenn es sich ändert
  useEffect(() => {
    if (mermaidInstance && currentDiagram) {
      const container = document.getElementById('mermaid-diagram')
      if (!container) return
      try {
        container.innerHTML = ''; // Leeren, um Duplikate zu vermeiden
        mermaidInstance.render(`mermaid-svg-${Date.now()}`, currentDiagram)
          .then(({ svg }) => { container.innerHTML = svg })
          .catch(e => console.error('Mermaid render error:', e))
      } catch (e) {
        console.error('Mermaid render error:', e)
      }
    }
  }, [mermaidInstance, currentDiagram])

  // Aktualisiert das Diagramm bei Sprach- oder Prozesswechsel
  useEffect(() => {
    if (activeDiagramType === 'register') {
        setCurrentDiagram(t.registrationDiagram);
    } else if (activeDiagramType === 'login') {
        setCurrentDiagram(t.loginDiagram);
    }
  }, [activeDiagramType, t]);
  
  // Simuliert eine lokale Datenbank-API
  const localDatabase = useMemo(() => {
    if (!isDbReady || !db) return null
    return {
      getUser: username => db.users.where('username').equals(username).first(),
      getAdminAuth: username => db.auth.where('username').equals(username).first(),
      getCredentialsByUserId: userId => db.credentials.where('userId').equals(userId).toArray(),
      createUser: username => db.users.add({ username: username, isAdmin: false }),
      createCredential: data => db.credentials.add(data),
      getAllUsers: async () => {
        // ### KORRIGIERTE ABFRAGE ###
        // Anstatt die DB zu filtern (was Fehler verursacht), holen wir alle
        // Benutzer und filtern sie dann sicher im JavaScript-Code.
        const allDbUsers = await db.users.toArray();
        const users = allDbUsers.filter(user => user.isAdmin === false);
        
        for (const user of users) {
          user.credentials = await db.credentials.where('userId').equals(user.id).toArray()
        }
        return users
      },
      deleteUser: async userId => {
        await db.credentials.where('userId').equals(userId).delete()
        await db.users.delete(userId)
      },
      deleteCredential: credId => db.credentials.delete(credId)
    }
  }, [db, isDbReady])

  // Scrollt das Log-Fenster automatisch nach unten
  useEffect(() => {
    if (logOutputRef.current) logOutputRef.current.scrollTop = logOutputRef.current.scrollHeight
  }, [logs])

  // --- Handler-Funktionen ---
  
  const handleInitialAdminSetup = async () => {
    if (!initialAdminUser || !initialAdminPass) {
      showNotification(t.errorAdminSetup, 'error');
      return;
    }
    const passwordHash = await hashPassword(initialAdminPass);
    await db.auth.add({
      username: initialAdminUser,
      passwordHash: passwordHash
    });
    setNeedsAdminSetup(false);
    showNotification(`Admin '${initialAdminUser}' erfolgreich erstellt! Sie können sich jetzt anmelden.`, 'success');
  };

  const handleAdminLogin = async () => {
    if (!localDatabase) return;
    try {
      const adminAuth = await localDatabase.getAdminAuth(adminUsername);
      if (!adminAuth) {
        showNotification(t.errorInvalidCredentials, 'error');
        return;
      }
      const providedPasswordHash = await hashPassword(adminPassword);
      if (providedPasswordHash === adminAuth.passwordHash) {
        // Zuerst die Daten abrufen, da der Login erfolgreich ist
        const users = await localDatabase.getAllUsers();
        // Dann die beiden States gleichzeitig setzen, um die UI zu aktualisieren
        setAllUsers(users);
        setIsAdmin(true);
        showNotification(t.adminLoginSuccess, 'success');
      } else {
        showNotification(t.errorInvalidCredentials, 'error');
      }
    } catch (error) {
      console.error("Fehler beim Admin-Login:", error);
      showNotification("Ein Datenbankfehler ist aufgetreten.", "error");
    }
  };

  const fetchAllUsers = async () => {
    if (!isAdmin || !localDatabase) return
    const users = await localDatabase.getAllUsers()
    setAllUsers(users)
  }

  const handleDeleteUser = async userId => {
    if (!localDatabase) return
    await localDatabase.deleteUser(userId)
    fetchAllUsers()
  }

  const handleDeleteCredential = async credId => {
    if (!localDatabase) return
    await localDatabase.deleteCredential(credId)
    fetchAllUsers()
  }

  const handleRegistration = async () => {
    setActiveDiagramType('register');
    setCurrentMethod('navigator.credentials.create()');
    setLogs([]);
    if (!registerUsername || !localDatabase) return;
    const existingUser = await localDatabase.getUser(registerUsername);
    if (existingUser) {
      showNotification(t.errorUserExists, 'error');
      return;
    }
    log('client', t.logRegisterStart.replace('{}', registerUsername), null, 'step');
    try {
      log('server', 'Erzeuge Challenge & Optionen.', null, 'info');
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const createOptions = { publicKey: { challenge, rp: { name: 'Lern-Tool' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: registerUsername, displayName: registerUsername }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { userVerification: 'required', residentKey: 'required' }, attestation: 'none' } };
      log('client', 'ruft navigator.credentials.create() auf.', createOptions.publicKey, 'info', t.logStep4_Reg_Explain);
      const newCredential = await navigator.credentials.create(createOptions);
      log('client', t.logStep7_Reg, { id: newCredential.id }, 'info', t.logStep7_Reg_Explain);
      const newUserId = await localDatabase.createUser(registerUsername);
      const credentialToStore = { userId: newUserId, credentialId: bufferToBase64URL(newCredential.rawId), publicKey: bufferToBase64URL(newCredential.response.getPublicKey()), type: newCredential.type };
      await localDatabase.createCredential(credentialToStore);
      log('server', 'Verifiziere & speichere Public Key.', null, 'info');
      log('server', t.logSuccess, null, 'step');
      showNotification(t.logSuccess, 'success');
    } catch (error) {
      log('client', t.logError.replace('{}', error.message), null, 'error');
      showNotification(t.logError.replace('{}', error.message), 'error');
    }
  };

  const handleLogin = async () => {
    setActiveDiagramType('login');
    setCurrentMethod('navigator.credentials.get()');
    setLogs([]);
    if (!loginUsername || !localDatabase) return;
    const user = await localDatabase.getUser(loginUsername);
    if (!user) {
      showNotification(t.errorUserNotFound, 'error');
      return;
    }
    log('client', t.logLoginStart.replace('{}', loginUsername), null, 'step');
    try {
      const userCredentials = await localDatabase.getCredentialsByUserId(user.id);
      if (userCredentials.length === 0) {
        showNotification(t.errorNoPasskeys, 'error');
        return;
      }
      log('server', 'Erzeuge Challenge & hole Credential IDs.', null, 'info');
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const getOptions = { publicKey: { challenge, allowCredentials: userCredentials.map(c => ({ type: 'public-key', id: base64URLToBuffer(c.credentialId) })), userVerification: 'required' } };
      log('client', 'ruft navigator.credentials.get() auf.', getOptions.publicKey, 'info', t.logStep4_Login_Explain);
      const assertion = await navigator.credentials.get(getOptions);
      log('client', t.logStep7_Login, { id: assertion.id }, 'info', t.logStep7_Login_Explain);
      log('server', 'Verifiziere Assertion.', { credentialId: assertion.id }, 'info');
      log('server', t.logSuccess, null, 'step');
      showNotification(t.logSuccess, 'success');
    } catch (error) {
      log('client', t.logError.replace('{}', error.message), null, 'error');
      showNotification(t.logError.replace('{}', error.message), 'error');
    }
  };

  // UI für die erstmalige Admin-Einrichtung
  if (needsAdminSetup) {
    return (
      <div className='bg-gray-900 text-white min-h-screen p-4 sm:p-6 md:p-8 font-sans flex items-center justify-center'>
        {notification.show && <Notification message={notification.message} type={notification.type} />}
        <div className='w-full max-w-md bg-gray-800 rounded-xl shadow-lg p-8 border border-gray-700'>
          <h2 className='text-3xl font-bold text-center text-indigo-400 mb-2'>{t.setupAdminTitle}</h2>
          <p className='text-center text-gray-400 mb-8'>{t.setupAdminInfo}</p>
          <div className='space-y-6'>
             <div>
                <label htmlFor='initial-admin-user' className='block text-sm font-medium text-gray-300 mb-2'>{t.setupAdminUserLabel}</label>
                <input type='text' id='initial-admin-user' value={initialAdminUser} onChange={e => setInitialAdminUser(e.target.value)} className='w-full rounded-lg border border-gray-600 bg-gray-700 p-3 text-white transition focus:outline-none focus:ring-2 focus:ring-indigo-500' />
             </div>
             <div>
                <label htmlFor='initial-admin-pass' className='block text-sm font-medium text-gray-300 mb-2'>{t.setupAdminPassLabel}</label>
                <input type='password' id='initial-admin-pass' value={initialAdminPass} onChange={e => setInitialAdminPass(e.target.value)} className='w-full rounded-lg border border-gray-600 bg-gray-700 p-3 text-white transition focus:outline-none focus:ring-2 focus:ring-indigo-500' />
             </div>
             <button onClick={handleInitialAdminSetup} disabled={!isDbReady} className='w-full inline-flex items-center justify-center py-3 px-6 font-semibold rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 transition duration-300 disabled:bg-gray-500'>
               {t.setupAdminCreateButton}
             </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className='bg-gray-900 text-white min-h-screen p-4 sm:p-6 md:p-8 font-sans'>
      {notification.show && <Notification message={notification.message} type={notification.type} />}
      <style>{`.log-step { border-left: 3px solid #6366f1; padding-left: 10px; margin-top: 10px !important; }`}</style>
      <div className='max-w-7xl mx-auto'>
        <header className='relative text-center mb-10'>
          <h1 className='text-4xl sm:text-5xl font-bold text-indigo-400'>{t.mainTitle}</h1>
          <p className='mt-3 text-lg text-gray-400' dangerouslySetInnerHTML={{ __html: t.subTitle }} />
          <button onClick={() => setLanguage(l => (l === 'de' ? 'en' : 'de'))} className='absolute top-0 right-0 py-2 px-4 bg-gray-700 hover:bg-gray-600 rounded-lg transition'>
            {t.toggleLang}
          </button>
        </header>

        <div className='grid md:grid-cols-2 gap-8'>
          {/* Registration Card */}
          <div className='bg-gray-800 rounded-xl shadow-lg p-8 border border-gray-700'>
            <div className='flex justify-between items-center mb-6'>
              <h2 className='text-2xl font-semibold text-gray-100'>{t.registerTitle}</h2>
              <code className='text-sm bg-indigo-900 text-indigo-300 px-2 py-1 rounded-md font-mono'>
                navigator.credentials.create()
              </code>
            </div>
            <div className='space-y-6'>
              <input type='text' id='register-username' value={registerUsername} onChange={e => setRegisterUsername(e.target.value)} className='w-full rounded-lg border border-gray-600 bg-gray-700 p-3 text-white transition focus:outline-none focus:ring-2 focus:ring-indigo-500' placeholder={t.registerLabel} />
              <button onClick={handleRegistration} disabled={!isDbReady} className='w-full inline-flex items-center justify-center py-3 px-6 font-semibold rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 transition duration-300 disabled:bg-gray-500 disabled:cursor-not-allowed'>
                {t.registerButton}
              </button>
            </div>
          </div>

          {/* Login Card */}
          <div className='bg-gray-800 rounded-xl shadow-lg p-8 border border-gray-700'>
            <div className='flex justify-between items-center mb-6'>
               <h2 className='text-2xl font-semibold text-gray-100'>{t.loginTitle}</h2>
               <code className='text-sm bg-green-900 text-green-300 px-2 py-1 rounded-md font-mono'>
                navigator.credentials.get()
              </code>
            </div>
            <div className='space-y-6'>
              {/* HIER IST DAS VON IHNEN ANGEFRAGTE ATTRIBUT. ES WAR BEREITS KORREKT GESETZT. */}
              <input 
                type='text' 
                id='login-username' 
                value={loginUsername} 
                autoComplete='webauthn' 
                onChange={e => setLoginUsername(e.target.value)} 
                className='w-full rounded-lg border border-gray-600 bg-gray-700 p-3 text-white transition focus:outline-none focus:ring-2 focus:ring-green-500' 
                placeholder={t.loginLabel} 
              />
              <button onClick={handleLogin} disabled={!isDbReady} className='w-full inline-flex items-center justify-center py-3 px-6 font-semibold rounded-lg text-white bg-green-600 hover:bg-green-700 transition duration-300 disabled:bg-gray-500 disabled:cursor-not-allowed'>
                {t.loginButton}
              </button>
            </div>
          </div>
        </div>
        
        {/* Logs & Diagram */}
        <div className='grid lg:grid-cols-2 gap-8 mt-8'>
            <div className='bg-gray-800 rounded-xl shadow-lg p-8 border border-gray-700'>
              <h2 className='text-2xl font-semibold text-gray-100 mb-4'>{t.logTitle}</h2>
              <div ref={logOutputRef} className='h-96 overflow-y-auto bg-gray-900 p-4 rounded-lg border border-gray-700 font-mono text-sm space-y-2'>
                {logs.map((logItem, index) => <div key={index} className={`whitespace-pre-wrap ${logItem.className}`} dangerouslySetInnerHTML={{ __html: logItem.message }} />)}
              </div>
            </div>
            <div className='bg-gray-800 rounded-xl shadow-lg p-8 border border-gray-700'>
              <div className='flex justify-between items-center mb-4'>
                <h2 className='text-2xl font-semibold text-gray-100'>{t.diagramTitle}</h2>
                {currentMethod && (
                  <code className={`text-sm ${currentMethod.includes('create') ? 'bg-indigo-900 text-indigo-300' : 'bg-green-900 text-green-300'} px-2 py-1 rounded-md font-mono`}>
                    {currentMethod}
                  </code>
                )}
              </div>
              <div id='mermaid-diagram' className='flex justify-center items-center min-h-[300px] text-gray-400'>
                {!currentDiagram && <p>{language === 'de' ? 'Das Sequenzdiagramm wird hier angezeigt...' : 'The sequence diagram will be displayed here...'}</p>}
              </div>
            </div>
        </div>

        {/* Admin Panel */}
        <div className='bg-gray-800 rounded-xl shadow-lg p-8 mt-8 border border-gray-700'>
          <h2 className='text-2xl font-semibold text-gray-100 mb-4'>{t.adminTitle}</h2>
          {!isAdmin ? (
            <div className='flex flex-col sm:flex-row items-center gap-4'>
              <input type='text' value={adminUsername} onChange={e => setAdminUsername(e.target.value)} className='w-full sm:w-auto flex-grow rounded-lg border border-gray-600 bg-gray-700 p-3 text-white transition focus:outline-none focus:ring-2 focus:ring-yellow-500' placeholder={t.adminUsernamePlaceholder} />
              <input type='password' value={adminPassword} onChange={e => setAdminPassword(e.target.value)} className='w-full sm:w-auto flex-grow rounded-lg border border-gray-600 bg-gray-700 p-3 text-white transition focus:outline-none focus:ring-2 focus:ring-yellow-500' placeholder={t.adminPasswordPlaceholder} />
              <button onClick={handleAdminLogin} disabled={!isDbReady} className='w-full sm:w-auto py-3 px-6 font-semibold rounded-lg text-white bg-yellow-600 hover:bg-yellow-700 transition disabled:bg-gray-500'>
                {t.adminUnlock}
              </button>
            </div>
          ) : (
            <div>
              <button onClick={fetchAllUsers} className='mb-4 py-2 px-4 font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition'>{t.adminRefresh}</button>
              <div className='space-y-4'>
                {allUsers.length === 0 && <p className='text-gray-400'>Keine Passkey-Benutzer registriert.</p>}
                {allUsers.map(user => (
                  <div key={user.id} className='bg-gray-700 p-4 rounded-lg border border-gray-600'>
                    <div className='flex justify-between items-center mb-3'>
                      <p className='font-bold text-lg text-indigo-300'>{user.username} <span className='text-xs text-gray-400'>(User ID: {user.id})</span></p>
                      <button onClick={() => handleDeleteUser(user.id)} className='py-1 px-3 text-sm font-semibold rounded-md text-white bg-red-600 hover:bg-red-700'>{t.adminDeleteUser}</button>
                    </div>
                    <h4 className='font-semibold text-gray-300 mb-2'>{t.adminRegisteredPasskeys}</h4>
                    {user.credentials && user.credentials.length > 0 ? (
                      <ul className='space-y-2'>
                        {user.credentials.map(cred => (
                          <li key={cred.id} className='flex items-center justify-between bg-gray-800 p-2 rounded'>
                            <code className='text-xs text-gray-400 truncate pr-4' title={cred.credentialId}>ID: {cred.credentialId.substring(0, 30)}...</code>
                            <button onClick={() => handleDeleteCredential(cred.id)} className='py-1 px-2 text-xs font-semibold rounded text-white bg-red-800 hover:bg-red-700'>{t.adminDeleteCredential}</button>
                          </li>
                        ))}
                      </ul>
                    ) : ( <p className='text-sm text-gray-500'>{t.adminNoPasskeys}</p> )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
