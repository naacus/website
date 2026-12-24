import React from 'react';
import { render, screen } from '@testing-library/react';
import { useCountUp, useRevealOnce } from './useRevealOnce';

function Probe({ target = 217 }) {
  const { ref, armed, revealed } = useRevealOnce();
  const value = useCountUp(target, { start: revealed, armed });
  return (
    <div ref={ref} data-testid="probe" data-armed={String(armed)} data-revealed={String(revealed)}>
      {value}
    </div>
  );
}

describe('useRevealOnce and useCountUp', () => {
  test('without visibility observation, content is shown at once with the final count', () => {
    // jsdom has no IntersectionObserver, like very old browsers and prerendering.
    render(<Probe />);
    const probe = screen.getByTestId('probe');
    expect(probe).toHaveAttribute('data-armed', 'false');
    expect(probe).toHaveAttribute('data-revealed', 'true');
    expect(probe).toHaveTextContent('217');
  });

  test('during react-snap prerendering, nothing is armed so the saved HTML stays visible', () => {
    const originalObserver = window.IntersectionObserver;
    const userAgent = jest.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('ReactSnap');
    window.IntersectionObserver = jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() }));
    try {
      render(<Probe />);
      const probe = screen.getByTestId('probe');
      expect(probe).toHaveAttribute('data-armed', 'false');
      expect(probe).toHaveAttribute('data-revealed', 'true');
      expect(probe).toHaveTextContent('217');
      expect(window.IntersectionObserver).not.toHaveBeenCalled();
    } finally {
      window.IntersectionObserver = originalObserver;
      userAgent.mockRestore();
    }
  });

  test('with reduced motion, nothing is armed even when observation is available', () => {
    const originalObserver = window.IntersectionObserver;
    const originalMatchMedia = window.matchMedia;
    window.IntersectionObserver = jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() }));
    window.matchMedia = jest.fn(() => ({ matches: true }));
    try {
      render(<Probe />);
      const probe = screen.getByTestId('probe');
      expect(probe).toHaveAttribute('data-armed', 'false');
      expect(probe).toHaveTextContent('217');
      expect(window.IntersectionObserver).not.toHaveBeenCalled();
    } finally {
      window.IntersectionObserver = originalObserver;
      window.matchMedia = originalMatchMedia;
    }
  });
});
