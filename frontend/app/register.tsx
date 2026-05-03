import RegisterScreen from '../src/screens/auth/RegisterScreen';
import { useRouter } from 'expo-router';

export default function Register() {
    const router = useRouter();
    return (
        <RegisterScreen
            navigation={{
                navigate: (screen: string) => router.push(`/${screen}` as any),
                replace:  (screen: string) => router.replace(`/${screen}` as any),
                goBack:   () => router.back(),
            }}
        />
    );
}