// Android home screen widget (react-native-android-widget). Rendered to RemoteViews, so only the
// library's widget primitives work here.
import { FlexWidget, TextWidget } from 'react-native-android-widget';

export type WidgetSnapshot = { fuel: string; price: string; name: string; street: string; discount: string };

export function BakasAndroidWidget({ s }: { s: WidgetSnapshot | null }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: '#121212', borderRadius: 22, padding: 14, flexDirection: 'column', justifyContent: 'space-between' }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between' }}>
        <TextWidget text="bakas." style={{ fontSize: 15, fontFamily: 'ArchivoTitle-Black', color: '#FFC21A' }} />
        <TextWidget text={s?.fuel ?? ''} style={{ fontSize: 12, fontFamily: 'Archivo-SemiBold', color: '#8A867C' }} />
      </FlexWidget>
      {s ? (
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text={s.price} style={{ fontSize: 40, fontFamily: 'ArchivoBoard-ExtraBold', color: '#F3F1EC' }} />
          <TextWidget text={s.name} maxLines={1} truncate="END" style={{ fontSize: 13, fontFamily: 'Archivo-Bold', color: '#F3F1EC' }} />
          <TextWidget text={s.discount || s.street} maxLines={1} truncate="END" style={{ fontSize: 12, fontFamily: 'Archivo-Regular', color: s.discount ? '#FFC21A' : '#C9C5BC' }} />
        </FlexWidget>
      ) : (
        <TextWidget text="Atidaryk Bakas" style={{ fontSize: 14, fontFamily: 'Archivo-SemiBold', color: '#C9C5BC' }} />
      )}
    </FlexWidget>
  );
}
