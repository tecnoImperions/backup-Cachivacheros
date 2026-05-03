import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
// @ts-ignore
import SellerProfileScreen from '../src/screens/profile/SellerProfileScreen';

export default function SellerProfile() {
    const router = useRouter();
    const params = useLocalSearchParams<{ sellerId?: string; seller?: string }>();

    const seller = useMemo(() => {
        try {
            return params.seller ? JSON.parse(params.seller) : null;
        } catch {
            return null;
        }
    }, [params.seller]);

    if (!params.sellerId) return null;

    return (
        <SellerProfileScreen
            route={{
                params: {
                    sellerId: params.sellerId,
                    seller,
                },
            }}
            navigation={{
                goBack: () => router.back(),
                navigate: (screen: string, p?: any) => {
                    if (screen === 'Chat') {
                        router.push({ pathname: '/chat' as any, params: p });
                    } else if (screen === 'ListingDetail') {
                        router.push({
                            pathname: '/listingdetail' as any,
                            params: { listing: JSON.stringify(p?.listing ?? p) },
                        });
                    }
                },
            }}
        />
    );
}