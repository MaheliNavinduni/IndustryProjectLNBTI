// The shopping cart and the business details, shared by all shop pages.
import { createContext, useContext, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from '../../app/api.js';
import { useAuth } from '../../app/auth.jsx';
import { useFeedback } from '../../app/feedback.jsx';
import { useApi } from '../../app/hooks.js';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

export function StoreProvider({ children }) {
  const { user, can } = useAuth();
  const { success, error } = useFeedback();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const canShop = can('shop.order');
  const cart = useApi(canShop ? '/cart' : null);
  const { data: site } = useApi('/site');

  const value = useMemo(() => {
    const change = async (action, message) => {
      try {
        cart.setData(await action());
        if (message) success(message);
        return true;
      } catch (problem) {
        error(problem);
        cart.reload();
        return false;
      }
    };
    return {
      site,
      cart: canShop ? cart : null,
      count: canShop ? cart.data?.itemCount ?? 0 : 0,
      add: async (product, quantity = 1) => {
        if (!user) {
          navigate(`/login?next=${encodeURIComponent(pathname)}`);
          return false;
        }
        if (!canShop) {
          error('Staff accounts cannot place orders. Sign in with a customer account.');
          return false;
        }
        return change(() => api.post('/cart/items', { productId: product.id, quantity }), `${product.name} is in your cart.`);
      },
      setQuantity: (productId, quantity) => change(() => api.put(`/cart/items/${productId}`, { quantity })),
      remove: (product) => change(() => api.delete(`/cart/items/${product.id}`), `${product.name} was removed.`),
    };
  }, [cart, site, canShop, user, pathname, navigate, success, error]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
