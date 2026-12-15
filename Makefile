.PHONY: install run eval test cases
install:
	python3 -m pip install -r requirements.txt
run:
	uvicorn app.main:app --reload --port 8000
cases:
	python3 -m evals.generate_cases
eval:
	python3 -m evals.run_eval
test:
	python3 -m pytest -q
