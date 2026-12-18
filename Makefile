.PHONY: test coverage docker-run

test:
	cd backend && go test ./...
	cd frontend && npm test

coverage:
	cd backend && go test ./... -coverprofile=coverage.out
	cd backend && go tool cover -func=coverage.out
	cd backend && go tool cover -html=coverage.out -o coverage.html
	cd frontend && npm run coverage

docker-run:
	docker build -t calculator .
	docker run --rm -p 8080:8080 calculator
