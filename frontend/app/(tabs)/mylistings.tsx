// app/(tabs)/mylistings.tsx
import MyListingsScreen from '../../src/screens/listings/MyListingsScreen';
import { useRouter } from 'expo-router';

// Serializa params: Expo Router solo acepta strings en la URL
function serializeParams(params?: any): Record<string, string> {
    if (!params) return {};
    const out: Record<string, string> = {};
    Object.entries(params).forEach(([k, v]) => {
        out[k] = typeof v === 'object' ? JSON.stringify(v) : String(v);
    });
    return out;
}

export default function MyListings() {
    const router = useRouter();

    const navigation = {
        navigate: (screen: string, params?: any) => {
            // Mapa exacto: nombre que llama MyListingsScreen → ruta real en app/
            const routeMap: Record<string, string> = {
                // "Nueva publicación" → tab create
                CreateListingScreen: '/(tabs)/create',
                // "Editar" → app/editlisting.tsx (debes crearlo si no existe)
                EditListingScreen:   '/editlisting',
                // "Ver publicación" → app/listingdetail.tsx
                ListingDetailScreen: '/listingdetail',
            };

            const route = routeMap[screen];
            if (!route) {
                console.warn(`[MyListings] Ruta no mapeada: "${screen}"`);
                return;
            }

            router.push({
                pathname: route as any,
                params: serializeParams(params),
            } as any);
        },
        goBack: () => router.back(),
    };

    return <MyListingsScreen navigation={navigation} />;
}