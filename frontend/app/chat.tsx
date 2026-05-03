import { useLocalSearchParams, useRouter } from 'expo-router';
import ChatScreen from '../src/screens/chat/ChatScreen';

export default function Chat() {
    const router = useRouter();
    const params = useLocalSearchParams();

    const routeParams = {
        listingId:      params.listingId ? parseInt(String(params.listingId), 10) : null,
        receiverId:     String(params.receiverId     ?? ''),
        title:          String(params.title          ?? 'Chat'),
        listingOwnerId: String(params.listingOwnerId ?? params.receiverId ?? ''),
        autoMessage:    params.autoMessage && params.autoMessage !== ''
                            ? String(params.autoMessage)
                            : null,
    };

    return (
        <ChatScreen
            route={{ params: routeParams }}
            navigation={{
                navigate: (screen: string, p?: any) => {
                    if (screen === 'SellerProfile') {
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