import { supabase } from './supabaseClient';

// ─── LISTINGS ────────────────────────────────────────────────

export const getListings = async ({ category, search, limit = 20, offset = 0 } = {}) => {
    let query = supabase
        .from('listings')
        .select('*, profiles(id, name, full_name, avatar, location)')
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

    if (category) query = query.eq('category', category);
    if (search)   query = query.ilike('title', `%${search}%`);

    const { data, error } = await query;
    if (error) throw error;
    return data;
};

export const getListingById = async (id) => {
    const { data, error } = await supabase
        .from('listings')
        .select('*, profiles(id, name, full_name, avatar, location, about_me, created_at)')
        .eq('id', id)
        .single();

    if (error) throw error;

    // Incrementar vistas
    await supabase
        .from('listings')
        .update({ views: (data.views || 0) + 1 })
        .eq('id', id);

    return data;
};

export const createListing = async (listingData) => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
        .from('listings')
        .insert([{ ...listingData, user_id: user.id }])
        .select()
        .single();

    if (error) throw error;
    return data;
};

export const updateListing = async (id, updates) => {
    const { data, error } = await supabase
        .from('listings')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data;
};

export const deleteListing = async (id) => {
    const { error } = await supabase
        .from('listings')
        .delete()
        .eq('id', id);

    if (error) throw error;
};

export const getMyListings = async () => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
};

// ─── MESSAGES / CHAT ─────────────────────────────────────────

export const getConversations = async () => {
    const { data: { user } } = await supabase.auth.getUser();

    // Traer todos los mensajes donde el usuario es sender o receiver
    // Usamos los FK que apuntan a profiles (no a auth.users)
    const { data, error } = await supabase
        .from('messages')
        .select(`
            *,
            listing:listings(id, title, image_url, status),
            sender:profiles!messages_sender_profile_fkey(id, name, full_name, avatar),
            receiver:profiles!messages_receiver_profile_fkey(id, name, full_name, avatar)
        `)
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .eq('deleted', false)
        .order('created_at', { ascending: false });

    if (error) throw error;

    // Agrupar por listing+contraparte — quedarse con el último mensaje
    // y contar mensajes no leídos
    const map = new Map();

    for (const msg of data) {
        const otherId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id;
        const key = `${msg.listing_id}-${otherId}`;

        if (!map.has(key)) {
            map.set(key, {
                listing_id:    msg.listing_id,
                other_user_id: otherId,
                listing:       msg.listing,
                last_message:  msg,   // ya está ordenado desc, el primero es el último
                unread_count:  0,
            });
        }

        // Contar no leídos: mensajes del otro hacia mí, sin leer
        if (msg.sender_id !== user.id && !msg.read) {
            map.get(key).unread_count += 1;
        }
    }

    return Array.from(map.values());
};

export const getMessages = async (listingId, otherUserId) => {
    const { data: { user } } = await supabase.auth.getUser();

    // Aseguramos que listingId sea número
    const lid = typeof listingId === 'string' ? parseInt(listingId, 10) : listingId;

    const { data, error } = await supabase
        .from('messages')
        .select(`
            *,
            sender:profiles!messages_sender_profile_fkey(id, name, full_name, avatar)
        `)
        .eq('listing_id', lid)
        .or(
            `and(sender_id.eq.${user.id},receiver_id.eq.${otherUserId}),` +
            `and(sender_id.eq.${otherUserId},receiver_id.eq.${user.id})`
        )
        .eq('deleted', false)
        .order('created_at', { ascending: true });

    if (error) throw error;
    return data;
};

export const sendMessage = async (listingId, receiverId, body) => {
    const { data: { user } } = await supabase.auth.getUser();

    // Aseguramos que listingId sea número
    const lid = typeof listingId === 'string' ? parseInt(listingId, 10) : listingId;

    const { data, error } = await supabase
        .from('messages')
        .insert([{
            listing_id:  lid,
            sender_id:   user.id,
            receiver_id: receiverId,
            body,
        }])
        .select(`
            *,
            sender:profiles!messages_sender_profile_fkey(id, name, full_name, avatar)
        `)
        .single();

    if (error) throw error;
    return data;
};

export const markMessagesAsRead = async (listingId, senderId) => {
    const { data: { user } } = await supabase.auth.getUser();

    const lid = typeof listingId === 'string' ? parseInt(listingId, 10) : listingId;

    await supabase
        .from('messages')
        .update({ read: true, read_at: new Date().toISOString() })
        .eq('listing_id', lid)
        .eq('sender_id', senderId)
        .eq('receiver_id', user.id)
        .eq('read', false);
};

// Realtime: suscribirse a mensajes nuevos en una conversación
export const subscribeToMessages = (listingId, otherUserId, callback) => {
    const lid = typeof listingId === 'string' ? parseInt(listingId, 10) : listingId;

    const channel = supabase
        .channel(`chat-${lid}-${otherUserId}`)
        .on(
            'postgres_changes',
            {
                event:  'INSERT',
                schema: 'public',
                table:  'messages',
                filter: `listing_id=eq.${lid}`,
            },
            (payload) => callback(payload.new)
        )
        .subscribe();

    return () => supabase.removeChannel(channel);
};

// ─── SELLER REVIEWS ──────────────────────────────────────────

export const getSellerReviews = async (sellerId) => {
    const { data, error } = await supabase
        .from('seller_reviews')
        .select(`
            *,
            reviewer:profiles!seller_reviews_reviewer_id_fkey(id, name, full_name, avatar)
        `)
        .eq('seller_id', sellerId)
        .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
};

export const getSellerStats = async (sellerId) => {
    const { data, error } = await supabase
        .from('seller_reviews')
        .select('rating')
        .eq('seller_id', sellerId);

    if (error) throw error;

    if (!data || data.length === 0) {
        return { average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
    }

    const count = data.length;
    const sum   = data.reduce((acc, r) => acc + r.rating, 0);
    const average = sum / count;

    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    data.forEach(r => { distribution[r.rating] = (distribution[r.rating] || 0) + 1; });

    return { average, count, distribution };
};

export const submitSellerReview = async (sellerId, rating, comment = '') => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
        .from('seller_reviews')
        .upsert({
            seller_id:   sellerId,
            reviewer_id: user.id,
            rating,
            comment: comment.trim() || null,
        }, { onConflict: 'seller_id,reviewer_id' })
        .select()
        .single();

    if (error) throw error;
    return data;
};

export const getMyReviewForSeller = async (sellerId) => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
        .from('seller_reviews')
        .select('*')
        .eq('seller_id', sellerId)
        .eq('reviewer_id', user.id)
        .maybeSingle();

    if (error) throw error;
    return data;
};

// ─── ORDERS ──────────────────────────────────────────────────

export const createOrder = async (listingId, sellerId, amount, notes = '') => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
        .from('orders')
        .insert([{
            listing_id: listingId,
            buyer_id:   user.id,
            seller_id:  sellerId,
            amount,
            notes,
        }])
        .select()
        .single();

    if (error) throw error;
    return data;
};

export const getMyPurchases = async () => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
        .from('orders')
        .select('*, listing:listings(id, title, image_url, price), seller:profiles!orders_seller_id_fkey(id, name, full_name, avatar)')
        .eq('buyer_id', user.id)
        .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
};

export const getMySales = async () => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
        .from('orders')
        .select('*, listing:listings(id, title, image_url, price), buyer:profiles!orders_buyer_id_fkey(id, name, full_name, avatar)')
        .eq('seller_id', user.id)
        .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
};

export const updateOrderStatus = async (orderId, status) => {
    const { data, error } = await supabase
        .from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', orderId)
        .select()
        .single();

    if (error) throw error;
    return data;
};

// ─── PROFILES ────────────────────────────────────────────────

export const getProfile = async (userId) => {
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

    if (error) throw error;
    return data;
};

export const updateProfile = async (updates) => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
        .from('profiles')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', user.id)
        .select()
        .single();

    if (error) throw error;
    return data;
};

export const getSellerListings = async (sellerId) => {
    const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('user_id', sellerId)
        .eq('status', 'active')
        .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
};