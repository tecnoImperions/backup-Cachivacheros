// app/(tabs)/purchases.tsx
import MyPurchasesScreen from '../../src/screens/orders/MyPurchasesScreen';
import { useRouter } from 'expo-router';

function serializeParams(params?: any): Record<string, string> {
    if (!params) return {};
    const out: Record<string, string> = {};
    Object.entries(params).forEach(([k, v]) => {
        out[k] = typeof v === 'object' ? JSON.stringify(v) : String(v);
    });
    return out;
}

export default function Purchases() {
    const router = useRouter();

    const navigation = {
        navigate: (screen: string, params?: any) => {
            const routeMap: Record<string, string> = {
                ChatScreen:          '/chat',
                ListingDetailScreen: '/listingdetail',
                SellerProfileScreen: '/seller-profile',
            };

            const route = routeMap[screen];
            if (!route) {
                console.warn(`[Purchases] Ruta no mapeada: "${screen}"`);
                return;
            }

            router.push({
                pathname: route as any,
                params: serializeParams(params),
            } as any);
        },
        goBack: () => router.back(),
    };

    return <MyPurchasesScreen navigation={navigation} />;
}