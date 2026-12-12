import Photo from '@/components/Photo';
import { photoKeyForCategory } from '@/lib/images';

// Small real photo that matches a food category (bakery, meals, produce...)
export default function FoodThumb({ category, src, size = 'h-11 w-11' }) {
  return <Photo src={src || undefined} name={photoKeyForCategory(category)} alt={category || 'Food'} className={`${size} shrink-0 rounded-lg`} width={120} />;
}
