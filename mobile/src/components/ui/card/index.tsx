'use client';
import React from 'react';
import { View } from 'react-native';
import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import { cardStyle } from './styles';

const cardHeaderStyle = tva({
  base: 'flex-col gap-1.5',
});

const cardBodyStyle = tva({
  base: 'flex-col',
});

const cardFooterStyle = tva({
  base: 'flex-row items-center gap-3 pt-2',
});

type ICardProps = React.ComponentPropsWithoutRef<typeof View> &
  VariantProps<typeof cardStyle> & {
    className?: string;
    size?: 'default' | 'sm';
  };

const Card = React.forwardRef<React.ComponentRef<typeof View>, ICardProps>(
  function Card({ className, size = 'default', ...props }, ref) {
    return (
      <View
        className={cardStyle({ size, class: className })}
        {...props}
        ref={ref}
      />
    );
  }
);

type ICardSubProps = React.ComponentPropsWithoutRef<typeof View> & {
  className?: string;
};

const CardHeader = React.forwardRef<
  React.ComponentRef<typeof View>,
  ICardSubProps
>(function CardHeader({ className, ...props }, ref) {
  return (
    <View
      ref={ref}
      {...props}
      className={cardHeaderStyle({ class: className })}
    />
  );
});

const CardBody = React.forwardRef<
  React.ComponentRef<typeof View>,
  ICardSubProps
>(function CardBody({ className, ...props }, ref) {
  return (
    <View
      ref={ref}
      {...props}
      className={cardBodyStyle({ class: className })}
    />
  );
});

const CardFooter = React.forwardRef<
  React.ComponentRef<typeof View>,
  ICardSubProps
>(function CardFooter({ className, ...props }, ref) {
  return (
    <View
      ref={ref}
      {...props}
      className={cardFooterStyle({ class: className })}
    />
  );
});

Card.displayName = 'Card';
CardHeader.displayName = 'CardHeader';
CardBody.displayName = 'CardBody';
CardFooter.displayName = 'CardFooter';

export { Card, CardBody, CardFooter, CardHeader };
