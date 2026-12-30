import { useEffect, useRef } from 'react';
import { useAppStore } from '../../store/appStore';
import { AERIAL, WALK, type Command } from './commands';
import { Icon } from './Icon';

const close = () => useAppStore.getState().setHelpOpen(false);

/** Boîte native : elle piège le focus, se ferme avec Échap et rend le focus au bouton d'aide. */
export function HelpDialog({ touch }: { touch: boolean }) {
  const open = useAppStore((state) => state.helpOpen);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!open) {
      dialog.current?.close();
      return;
    }
    dialog.current?.showModal();
    // Un clic sur le voile vise la page ou la boîte selon les navigateurs, jamais la feuille.
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.help-sheet')) close();
    };
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, [open]);

  const input = touch ? 'touch' : 'pointer';
  return (
    <dialog
      ref={dialog}
      className="help"
      aria-labelledby="titre-aide"
      onClose={close}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="paper help-sheet">
        <button type="button" className="icon-button help-close" aria-label="Fermer l’aide" onClick={close}>
          <Icon name="close" />
        </button>
        <h2 id="titre-aide">Comment explorer</h2>
        <p className="help-intro">
          Une année racontée le long d’une route, de janvier à décembre. Regardez-la de haut ou parcourez-la à pied : c’est le
          même paysage.
        </p>
        <div className="help-modes">
          <CommandList title="Maquette" commands={AERIAL[input].commands} />
          <CommandList title="Promenade" commands={WALK[input].commands} />
        </div>
        <p className="help-note">
          {!touch && (
            <>
              <kbd>Échap</kbd> ferme une fiche.{' '}
            </>
          )}
          Les fiches marquées « Exemple à remplacer » sont fictives.
        </p>
        <button type="button" className="text-button" onClick={() => useAppStore.getState().backHome()}>
          Revoir l’accueil
        </button>
      </div>
    </dialog>
  );
}

function CommandList({ title, commands }: { title: string; commands: Command[] }) {
  return (
    <section>
      <h3>{title}</h3>
      <dl>
        {commands.map(({ action, gestures = [], keys = [] }) => (
          <div key={action}>
            <dt>{action}</dt>
            <dd>
              {gestures.join(', ')}
              {gestures.length > 0 && keys.length > 0 && ' ou '}
              {keys.map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
