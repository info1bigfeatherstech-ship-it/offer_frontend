import { useState, useEffect } from 'react';

/**
 * useTypewriterPlaceholder
 * Creates a smooth typewriter effect for search input placeholders.
 * Continuously types category names letter-by-letter, pauses, backspaces,
 * and cycles through categories from your catalog.
 */
export const useTypewriterPlaceholder = (
  categories = [],
  prefix = 'Search Product ',
  suffix = ''
) => {
  const defaultList = [
    'Baby Items & Toys',
    'Electronics & Gadgets',
    'Jewellery & Accessories',
    'Home Decor',
    'Kitchen & Dining',
    'Travel & Outdoor',
    'Sports & Fitness',
    'Gifts & Lifestyle',
  ];

  const words = categories.length > 0 ? categories : defaultList;

  const [wordIndex, setWordIndex] = useState(0);
  const [subIndex, setSubIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (!words || words.length === 0) return;

    const currentWord = words[wordIndex % words.length] || '';

    // Pause when fully typed
    if (isPaused) {
      const timer = setTimeout(() => {
        setIsPaused(false);
        setIsDeleting(true);
      }, 1800);
      return () => clearTimeout(timer);
    }

    // Pause briefly when fully deleted before starting next word
    if (isDeleting && subIndex === 0) {
      const timer = setTimeout(() => {
        setIsDeleting(false);
        setWordIndex((prev) => (prev + 1) % words.length);
      }, 250);
      return () => clearTimeout(timer);
    }

    // Finished typing current word
    if (!isDeleting && subIndex === currentWord.length) {
      setIsPaused(true);
      return;
    }

    // Typing speed: 75ms forward, 35ms backward
    const speed = isDeleting ? 35 : 75;

    const timer = setTimeout(() => {
      setSubIndex((prev) => prev + (isDeleting ? -1 : 1));
    }, speed);

    return () => clearTimeout(timer);
  }, [subIndex, isDeleting, isPaused, wordIndex, words]);

  const currentCategory = words[wordIndex % words.length] || '';
  const typedPart = currentCategory.substring(0, subIndex);

  return `${prefix}${typedPart}${suffix}`;
};

export default useTypewriterPlaceholder;
