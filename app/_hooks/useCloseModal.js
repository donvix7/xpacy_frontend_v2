import {useRef, useEffect} from "react"
export const useCloseModal = (close) => {
    const ref = useRef();
    useEffect(() => {
        const handleClick = (e) => {
            if (e.target instanceof Element && e.target.closest('[data-modal-portal="true"]')) {
                return;
            }
            if(ref.current && !ref.current.contains(e.target)){
                close();
            }
        }
        document.addEventListener('click', handleClick, true)
        return () => document.removeEventListener("click", handleClick, true)
    }, [close]);
    return ref
}