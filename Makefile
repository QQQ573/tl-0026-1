.PHONY: build up down restart logs clean

build:
	docker-compose build

up:
	docker-compose up -d

down:
	docker-compose down

restart:
	docker-compose restart

logs:
	docker-compose logs -f

clean:
	docker-compose down -v

backend-shell:
	docker-compose exec backend sh

frontend-shell:
	docker-compose exec frontend sh
