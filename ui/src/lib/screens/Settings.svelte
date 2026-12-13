<script lang="ts">
  import { getVersion } from "@tauri-apps/api/app";
  import { setDeviceName, setPrefs, type PrefsPatch } from "../api";
  import { app } from "../state.svelte";
  import { icons } from "../icons";
  import { copyText } from "../clipboard";

  let nameDraft = $state<string | null>(null);
  let saving = $state(false);
  let saveError = $state<string | null>(null);
  let savedFlash = $state(false);
  let fpCopied = $state(false);
  let certCopied = $state(false);
  let version = $state<string | null>(null);
  let prefBusy = $state<string | null>(null);
  let prefError = $state<string | null>(null);

  getVersion()
    .then((v) => (version = v))
    .catch(() => {});

  const displayName = $derived(nameDraft ?? app.identity?.name ?? "");
  const dirty = $derived(
    app.identity != null && displayName.trim() !== app.identity.name,
  );

  async function saveName() {
    if (saving) return;
    saving = true;
    saveError = null;
    try {
      app.identity = await setDeviceName(displayName);
      nameDraft = null;
      savedFlash = true;
      setTimeout(() => (savedFlash = false), 2000);
    } catch (e) {
      saveError = e instanceof Error ? e.message : String(e);
    } finally {
      saving = false;
    }
  }

  async function copyFp() {
    if (!app.identity) return;
    const ok = await copyText(app.identity.fingerprint);
    if (ok) {
      fpCopied = true;
      setTimeout(() => (fpCopied = false), 1600);
    }
  }

  async function copyCert() {
    if (!app.identity?.certB64) return;
    const ok = await copyText(app.identity.certB64);
    if (ok) {
      certCopied = true;
      setTimeout(() => (certCopied = false), 1600);
    }
  }

  async function togglePref<K extends keyof PrefsPatch>(key: K, value: PrefsPatch[K]) {
    if (prefBusy) return;
    prefBusy = String(key);
    prefError = null;
    const previous = { ...app.prefs };
    app.prefs = { ...app.prefs, [key]: value };
    try {
      app.prefs = await setPrefs({ [key]: value });
    } catch (e) {
      app.prefs = previous;
      prefError = e instanceof Error ? e.message : String(e);
    } finally {
      prefBusy = null;
    }
  }
</script>

<header class="page-head">
  <div>
    <h1>Settings</h1>
    <p class="page-sub">This device — who the network sees.</p>
  </div>
</header>

<div class="group">
  <p class="group-label">Device name</p>
  <section class="card">
    <div class="row">
      <input
        type="text"
        value={displayName}
        oninput={(e) => (nameDraft = e.currentTarget.value)}
        maxlength="64"
        aria-label="Device name"
        spellcheck="false"
      />
      <button type="button" class="btn btn-primary" disabled={!dirty || saving} onclick={() => void saveName()}>
        {saving ? "Saving…" : savedFlash ? "Saved ✓" : "Save"}
      </button>
    </div>
    {#if saveError}
      <p class="row-note error" role="alert">{saveError}</p>
    {:else}
      <p class="row-note">Renaming while receive mode is on restarts the announcement.</p>
    {/if}
  </section>
</div>

<div class="group">
  <p class="group-label">Fingerprint</p>
  <section class="card">
    <div class="row">
      <div class="fp-copy">
        <code class="fp mono">{app.identity?.fingerprint ?? "—"}</code>
        <p class="row-note fp-note">
          The short code friends can check out-of-band to be sure it's really you.
        </p>
      </div>
      <button type="button" class="btn btn-ghost" onclick={() => void copyFp()}>
        <span class="ico ico-16">{@html icons.copy}</span>
        {fpCopied ? "Copied ✓" : "Copy"}
      </button>
    </div>
  </section>
</div>

<div class="group">
  <p class="group-label">Certificate</p>
  <section class="card">
    <div class="row">
      <div class="fp-copy">
        <code class="fp mono">{app.identity?.certB64 ?? "—"}</code>
        <p class="row-note fp-note">
          Paste this with the fingerprint when adding this device by address (campus Wi-Fi, or <code>todoke send --addr</code>).
        </p>
      </div>
      <button type="button" class="btn btn-ghost" onclick={() => void copyCert()} disabled={!app.identity?.certB64}>
        <span class="ico ico-16">{@html icons.copy}</span>
        {certCopied ? "Copied ✓" : "Copy"}
      </button>
    </div>
  </section>
</div>

<div class="group">
  <p class="group-label">On this computer</p>
  <section class="card">
    <div class="row">
      <div class="switch-copy">
        <span class="switch-title">Receive when Todoke launches</span>
        <span class="row-note nested">Appear on the network as soon as the app starts.</span>
      </div>
      <button
        type="button"
        class="switch"
        class:on={app.prefs.listenOnLaunch}
        role="switch"
        aria-checked={app.prefs.listenOnLaunch}
        aria-label="Receive when Todoke launches"
        disabled={prefBusy !== null}
        onclick={() => void togglePref("listenOnLaunch", !app.prefs.listenOnLaunch)}
      >
        <span class="knob"></span>
      </button>
    </div>
    <div class="row">
      <div class="switch-copy">
        <span class="switch-title">Keep running in the tray</span>
        <span class="row-note nested">Closing the window hides Todoke; Quit from the tray exits.</span>
      </div>
      <button
        type="button"
        class="switch"
        class:on={app.prefs.closeToTray}
        role="switch"
        aria-checked={app.prefs.closeToTray}
        aria-label="Keep running in the tray"
        disabled={prefBusy !== null}
        onclick={() => void togglePref("closeToTray", !app.prefs.closeToTray)}
      >
        <span class="knob"></span>
      </button>
    </div>
    <div class="row">
      <div class="switch-copy">
        <span class="switch-title">Notify when files arrive</span>
        <span class="row-note nested">A system notification with the count and size.</span>
      </div>
      <button
        type="button"
        class="switch"
        class:on={app.prefs.notifyOnArrival}
        role="switch"
        aria-checked={app.prefs.notifyOnArrival}
        aria-label="Notify when files arrive"
        disabled={prefBusy !== null}
        onclick={() => void togglePref("notifyOnArrival", !app.prefs.notifyOnArrival)}
      >
        <span class="knob"></span>
      </button>
    </div>
    <div class="row">
      <div class="switch-copy">
        <span class="switch-title">Start Todoke when I log in</span>
        <span class="row-note nested">Opens in the tray. Pair with receive-on-launch if you want files waiting.</span>
      </div>
      <button
        type="button"
        class="switch"
        class:on={app.prefs.startAtLogin}
        role="switch"
        aria-checked={app.prefs.startAtLogin}
        aria-label="Start Todoke when I log in"
        disabled={prefBusy !== null}
        onclick={() => void togglePref("startAtLogin", !app.prefs.startAtLogin)}
      >
        <span class="knob"></span>
      </button>
    </div>
    {#if prefError}
      <p class="row-note error" role="alert">{prefError}</p>
    {/if}
  </section>
</div>

<div class="group">
  <p class="group-label">Folders</p>
  <section class="card">
    <dl class="paths">
      <div class="row">
        <dt>Data directory</dt>
        <dd>{app.identity?.dataDir ?? "—"}</dd>
      </div>
      <div class="row">
        <dt>Staging (in-progress transfers)</dt>
        <dd>{app.identity?.stagingDir ?? "—"}</dd>
      </div>
      <div class="row">
        <dt>Default receive target</dt>
        <dd>{app.identity?.defaultTarget ?? "—"}</dd>
      </div>
    </dl>
  </section>
</div>

<footer class="foot">
  <p>
    Todoke {version ? `v${version}` : ""} — free and open-source (MIT OR
    Apache-2.0). No accounts. No telemetry. Transfers stay on your network.
  </p>
</footer>

<style>
  .group {
    max-width: 46rem;
    margin-bottom: 24px;
  }

  .group-label {
    font-size: var(--fs-xs);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-2);
    margin: 0 0 6px 12px;
  }

  .card {
    padding: 4px 16px;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 44px;
    padding: 8px 0;
  }

  .row + .row,
  .row-note {
    border-top: 1px solid var(--sep);
  }

  .row-note {
    color: var(--text-2);
    font-size: var(--fs-sm);
    margin: 0;
    padding: 8px 0;
    min-height: 32px;
  }

  .error {
    color: var(--err);
    user-select: text;
  }

  input {
    flex: 1;
    min-width: 0;
    background: var(--inset);
    border: 1px solid transparent;
    border-radius: var(--r-input);
    padding: 7px 11px;
    font-size: var(--fs-body);
    transition:
      border-color var(--dur-1) var(--ease-out),
      box-shadow var(--dur-1) var(--ease-out);
  }

  input:focus {
    outline: none;
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  .fp-copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    flex: 1;
  }

  .fp {
    font-size: 11.5px;
    color: var(--text);
    background: var(--inset);
    border-radius: var(--r-input);
    padding: 7px 11px;
    letter-spacing: 0.03em;
    user-select: text;
    overflow-x: auto;
    white-space: nowrap;
  }

  .fp-note {
    border-top: none;
    padding: 0;
    min-height: 0;
  }

  .fp-note code {
    font-family: var(--mono);
    font-size: var(--fs-xs);
    background: var(--inset);
    border-radius: 6px;
    padding: 1px 5px;
  }

  .btn-ghost {
    align-self: center;
  }

  .paths {
    margin: 0;
  }

  .paths .row {
    justify-content: flex-start;
  }

  .paths dt {
    color: var(--text);
    font-size: var(--fs-body);
    flex: none;
  }

  .paths dd {
    margin: 0;
    color: var(--text-2);
    font-size: var(--fs-sm);
    font-family: var(--mono);
    text-align: right;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    user-select: text;
    min-width: 0;
    flex: 1;
  }

  .foot {
    color: var(--text-3);
    font-size: var(--fs-xs);
    border-top: 1px solid var(--sep);
    padding-top: 16px;
    max-width: 46rem;
  }

  .switch-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    flex: 1;
  }

  .switch-title {
    color: var(--text);
    font-size: var(--fs-body);
    font-weight: 500;
  }

  .row-note.nested {
    border-top: none;
    padding: 0;
    min-height: 0;
  }

  .switch {
    width: 40px;
    height: 24px;
    flex: none;
    border-radius: var(--r-pill);
    background: var(--fill);
    box-shadow: inset 0 0 0 1px var(--hairline);
    position: relative;
    transition:
      background var(--dur-2) var(--ease-out),
      box-shadow var(--dur-2) var(--ease-out),
      transform var(--dur-1) var(--ease-out);
  }

  .switch .knob {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    transition:
      transform var(--dur-2) var(--ease-out),
      background var(--dur-2) var(--ease-out);
  }

  .switch.on {
    background: var(--accent);
    box-shadow: none;
  }

  .switch.on .knob {
    transform: translateX(16px);
    background: var(--on-accent);
  }

  .switch:disabled {
    opacity: 0.55;
  }
</style>
