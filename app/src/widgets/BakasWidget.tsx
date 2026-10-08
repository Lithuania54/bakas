// iOS home screen widget (expo-widgets, SwiftUI). Runs in the widget extension: no hooks, no
// module constants, no async; everything it needs arrives as props via updateSnapshot().
import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, lineLimit, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type BakasWidgetProps = { fuel: string; price: string; name: string; street: string; discount: string };

const BakasWidget = (p: BakasWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const small = env.widgetFamily === 'systemSmall';
  return (
    <VStack alignment="leading" spacing={2} modifiers={[containerBackground('#121212', 'widget'), widgetURL('bakas://'), padding({ all: 2 })]}>
      <HStack>
        <Text modifiers={[font({ size: 14, weight: 'black' }), foregroundStyle('#FFC21A')]}>bakas.</Text>
        <Spacer />
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle('#8A867C')]}>{p.fuel}</Text>
      </HStack>
      <Spacer />
      <Text modifiers={[font({ size: small ? 38 : 44, weight: 'heavy', design: 'default' }), foregroundStyle('#F3F1EC')]}>{p.price}</Text>
      <Text modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle('#F3F1EC'), lineLimit(1)]}>{p.name}</Text>
      <Text modifiers={[font({ size: 12 }), foregroundStyle(p.discount ? '#FFC21A' : '#C9C5BC'), lineLimit(1)]}>{p.discount || p.street}</Text>
    </VStack>
  );
};

export default createWidget<BakasWidgetProps>('BakasWidget', BakasWidget);
