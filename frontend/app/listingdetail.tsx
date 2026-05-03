import { useLocalSearchParams, useRouter } from 'expo-router';
import ListingDetailScreen from '../src/screens/listings/ListingDetailScreen';

export default function ListingDetail() {
    const router  = useRouter();
    const params  = useLocalSearchParams();
    const listing = params.listing ? JSON.parse(params.listing as string) : null;

    return (
        <ListingDetailScreen
            route={{ params: { listing } }}
            navigation={{
                navigate: (screen: string, p?: any) => {
                    if (screen === 'Chat') {
                        router.push({
                            pathname: '/chat' as any,
                            params: {
                                listingId:      String(p?.listingId ?? ''),
                                receiverId:     String(p?.receiverId ?? ''),
                                title:          String(p?.title ?? ''),
                                listingOwnerId: String(p?.listingOwnerId ?? ''),
                                autoMessage:    p?.autoMessage ? String(p.autoMessage) : '',
                            },
                        });
                    } else if (screen === 'SellerProfile') {
                        router.push({
                            pathname: '/seller-profile' as any,
                            params: {
                                sellerId:   String(p?.sellerId ?? ''),
                                sellerName: String(p?.sellerName ?? ''),
                            },
                        });
                    } else {
                        router.push({ pathname: `/${screen.toLowerCase()}` as any, params: p });
                    }
                },
                goBack: () => router.back(),
            }}
        />
    );
}