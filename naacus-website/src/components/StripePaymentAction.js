import React from 'react';
import { Button } from '@fluentui/react-components';

function StripePaymentAction({
  item,
  stripePublishableKey,
  buyButtonWrapClassName,
  fallbackButtonClassName,
  fallbackButtonText,
  onFallbackClick,
  onBuyButtonClick,
  clientReferenceId = '',
}) {
  const hasBuyButton = Boolean(item.buyButtonId && stripePublishableKey);

  if (hasBuyButton) {
    return (
      <div className={buyButtonWrapClassName}>
        {/* client-reference-id goes to Stripe with the payment (the Donate page's region); the key
            remounts the button when it changes, so Stripe reads the new value. */}
        <stripe-buy-button
          key={clientReferenceId || 'none'}
          buy-button-id={item.buyButtonId}
          {...(clientReferenceId ? { 'client-reference-id': clientReferenceId } : {})}
          publishable-key={stripePublishableKey}
          onClick={() => onBuyButtonClick?.(item)}
        />
      </div>
    );
  }

  return (
    <Button
      appearance="primary"
      className={fallbackButtonClassName}
      onClick={() => onFallbackClick?.(item)}
    >
      {fallbackButtonText}
    </Button>
  );
}

export default StripePaymentAction;
