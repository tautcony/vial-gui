### vial-gui

# Docs and getting started

### Please visit [get.vial.today](https://get.vial.today/) to get started with Vial

Vial is an open-source cross-platform (Windows, Linux and Mac) GUI and a QMK fork for configuring your keyboard in real time.


![](https://get.vial.today/img/vial-win-1.png)


---


#### Releases

Visit https://get.vial.today/ to download a binary release of Vial.

#### Development

Python 3.12 is used for the uv-managed development environment. The legacy release scripts still build with Python 3.6 because the free/PyPI version of `fbs` officially supports Python 3.5 and 3.6 only.

Install dependencies with [uv](https://docs.astral.sh/uv/):

```
uv sync
```

To include the test dependencies:

```
uv sync --group test
```

To launch the application:

```
uv run python src/main/python/main.py
```

The fbs development runner is also available:

```
uv run fbs run
```

To run the test suite:

```
uv run --group test pytest -v src/main/python/test
```

If uv cannot find Python 3.12 automatically, install or point it at a local interpreter first:

```
uv python install 3.12
uv sync --python 3.12
```

To install the legacy fbs build dependencies:

```
uv sync --group legacy-build
```
