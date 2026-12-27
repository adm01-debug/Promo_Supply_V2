-- Volta da 20270112100000: desliga o destino. A linha fica, porque as entregas apontam para ela.
update public.evento_destinos set ativo = false where nome = 'gifts';
