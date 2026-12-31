import { useEffect, useRef } from 'react';
import { getOverlayBackController } from './overlayStack';

export function useOverlayBack(
  open: boolean,
  onClose: () => void,
  skipPopRef?: { current: boolean },
): void {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const controller = getOverlayBackController();
    if (!controller) {
      return;
    }

    const id = controller.open(() => {
      onCloseRef.current();
    });

    return () => {
      if (skipPopRef?.current) {
        controller.consume(id);
      } else {
        controller.dismiss(id);
      }
    };
  }, [open, skipPopRef]);
}
