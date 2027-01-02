import { useIsFetching } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { UserTier } from '@/components/common/UserTier';
import { requestProblems, type ProblemsAccount } from '@/domains/practice/api';
import Modal from '@/shared/ui/Modal';
import './TierPromotion.css';

type Promotion = { previous_tier?: string; tier: string; score: number };

// Two staggered bursts. Keep the particles inside the dialog and out of its tab order.
function Fireworks() {
  return (
    <div className="tier-fireworks" aria-hidden>
      {Array.from({ length: 36 }, (_, i) => {
        const angle = (i * Math.PI) / 9;
        const radius = [63, 87, 50, 75, 94][i % 5];
        return (
          <i
            key={i}
            style={
              {
                '--dx': Math.cos(angle) * radius + 'px',
                '--dy': Math.sin(angle) * radius + 'px',
                '--turn': i * 47 + 'deg',
                animationDelay: `calc(var(--reveal) + ${(i < 18 ? 0 : 180) + (i % 4) * 21}ms)`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

export default function TierPromotion({
  token,
  account,
}: {
  token: string;
  account?: ProblemsAccount;
}) {
  const tier = account?.user_tier;
  const pending = account?.tier_promotion_pending ? tier : null;
  const lastTier = useRef<string | null>(null);
  const [promotion, setPromotion] = useState<Promotion | null>(null);
  const [open, setOpen] = useState(false);
  const requested = useRef<string | null>(null);
  const refreshing = useIsFetching({ queryKey: ['practice', 'problem'] }) > 0;

  // Prefer what was on screen before this solve (even after a demotion).
  // On a fresh page the server provides the previous milestone instead.
  useEffect(() => {
    if (!pending && tier) lastTier.current = tier;
  }, [pending, tier]);

  useEffect(() => {
    if (open || refreshing || (!pending && !promotion)) return;
    // The correct-answer dialog is portalled to the body. Wait for its actual
    // removal, including Escape, backdrop clicks and solved.ac navigation.
    const observer = new window.MutationObserver(resume);
    function resume() {
      observer.disconnect();
      if (document.hidden) return;
      const dialog = document.querySelector('dialog[open]');
      if (dialog) {
        observer.observe(dialog, {
          attributes: true,
          attributeFilter: ['open'],
        });
        if (dialog.parentNode)
          observer.observe(dialog.parentNode, { childList: true });
        return;
      }
      if (promotion) {
        setOpen(true);
      } else if (pending && requested.current !== pending) {
        requested.current = pending;
        const previous = lastTier.current;
        void requestProblems<{ promotion: Promotion | null }>(
          '/me/tier-promotion',
          {
            method: 'POST',
            token,
          },
        )
          .then(({ promotion }) => {
            if (!promotion) return;
            lastTier.current = promotion.tier;
            setPromotion({
              ...promotion,
              previous_tier: previous ?? promotion.previous_tier,
            });
          })
          .catch(() => {
            // Keep the submission result usable when the workspace is unavailable.
            requested.current = null;
          });
      }
    }
    const frame = window.requestAnimationFrame(resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', resume);
    };
  }, [open, pending, promotion, refreshing, token]);

  if (!open || !promotion) return null;
  const previous = promotion.previous_tier;
  const flip = Boolean(previous && previous !== promotion.tier);
  function close() {
    setOpen(false);
    setPromotion(null);
  }
  return (
    <Modal
      aria-labelledby="promotion-title"
      aria-describedby="promotion-score"
      onClose={close}
    >
      <section
        className="zoj-modal-shell tier-promotion"
        data-size="sm"
        data-flip={flip || undefined}
      >
        <button
          className="zoj-modal-close"
          type="button"
          aria-label="닫기"
          onClick={close}
        >
          <X size={19} aria-hidden />
        </button>
        <div className="tier-promotion-art" aria-hidden>
          <Fireworks />
          <div className="tier-promotion-medal">
            {flip && <UserTier tier={previous} />}
            <UserTier tier={promotion.tier} />
          </div>
        </div>
        <h2 id="promotion-title">
          {promotion.tier}
          {promotion.tier === '새싹' ? '으로' : '로'} 승격되었습니다!
        </h2>
        <p id="promotion-score">
          ZOJ 레이팅 <strong>{promotion.score.toLocaleString('ko-KR')}</strong>
        </p>
        <button
          type="button"
          className="practice-button practice-button--primary"
          onClick={close}
        >
          확인
        </button>
      </section>
    </Modal>
  );
}
