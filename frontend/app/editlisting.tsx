// app/editlisting.tsx
// Coloca este archivo en: app/editlisting.tsx
import EditListingScreen from '../src/screens/listings/EditListingScreen';
import { useRouter, useLocalSearchParams } from 'expo-router';

export default function EditListing() {
    const router = useRouter();
    const params = useLocalSearchParams();

    // El listing viene serializado como JSON string desde el router.push
    let listing = null;
    if (params.listing) {
        try {
            listing = typeof params.listing === 'string'
                ? JSON.parse(params.listing)
                : params.listing;
        } catch {
            listing = null;
        }
    }

    const navigation = {
        navigate: (screen: string, p?: any) => {
            const routeMap: Record<string, string> = {
                ListingDetailScreen: '/listingdetail',
                MyListingsScreen:    '/(tabs)/mylistings',
            };
            const route = routeMap[screen] ?? `/${screen.toLowerCase()}`;
            router.push({ pathname: route as any, params: p } as any);
        },
        goBack: () => router.back(),
        replace: (screen: string) => {
            router.replace('/(tabs)/mylistings' as any);
        },
    };

    return (
        <EditListingScreen
            navigation={navigation}
            route={{ params: { listing } }}
        />
    );
}