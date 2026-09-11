(function(w) {
  w.AppBuilder = w.AppBuilder || {};

  var AppBuilder = w.AppBuilder;

  AppBuilder.UI = AppBuilder.UI || {};

  /**
   * Configures a Typeahead UI.
   *
   * Required markup
   *
   * <div class="form-group fl-typeahead" id="target">
   *   <select placeholder="Start typing..."></select>
   * </div>
   *
   * @param {String|Node|jQuery} el - Selector or node for the target element
   * @param {Object} params - A map of parameters for the constructor
   * @param {String|Array} [params.value] - Value to initialize the field with
   * @param {Array} [params.options] - A list of options available
   * @param {Boolean} [params.freeInput=true] - When set to FALSE, users can only input options in the predefined list (default: TRUE)
   * @param {Number} [params.maxItems] - Maximum number of options users can select
   * @param {String} [params.placeholder="Start typing..."] - Typeahead placeholder
   * @param {String} [params.order] - Typeahead options order
   * @returns {Object} Typeahead instance
   */
  AppBuilder.UI.Typeahead = function(el, params) {
    params = params || {};

    var $el = $(el);

    if (!$el.length) {
      throw new Error(T('app.typeahead.error.targetMissing'));
    }

    if ($el.length > 1) {
      $el = $el.eq(0);
    }

    var $typeahead;
    var instance = $el.data('flTypeahead');
    var changeListeners = [];
    var optionsList = params.options || [];
    var valueProp = optionsList.length && optionsList[0].id ? 'id' : 'label';
    var lastValidValue = params.value;
    var skipOnChange = false;
    let isLocked = false;

    if (instance) {
      return instance;
    }

    instance = {};

    /**
     * Initialize typeahead
     * @returns {undefined}
     */
    function initTypeahead() {
      $typeahead = $el.selectize({
        plugins: ['remove_button'],
        placeholder: params.placeholder || T('app.typeahead.placeholder'),
        loadingClass: 'loading',
        hideSelected: false,
        items: params.value && params.value.length ? params.value : [],
        maxItems: params.maxItems ? params.maxItems : null,
        options: optionsList,
        createOnBlur: params.freeInput !== false,
        labelField: 'label',
        valueField: valueProp,
        searchField: 'label',
        sortField: params.order ? {
          field: 'label',
          direction: params.order
        } : null,
        create: params.freeInput !== false ? function(input) {
          return {
            id: input,
            label: input
          };
        } : false
      })[0].selectize;

      attachObservers();
    }

    initTypeahead();

    if (params.readonly) {
      $typeahead.disable();
      $typeahead.lock();
    }

    /**
     * Gets the selected options of the Typeahead
     * @returns {Array} Typeahead value
     */
    function get() {
      return $typeahead.items;
    }

    /**
     * Sets the selection of values
     * @param {Array} value - New list of values
     * @param {Boolean} [triggerChange=true] - If FALSE, change callback will not be triggered
     * @returns {undefined}
     */
    function set(value, triggerChange) {
      skipOnChange = triggerChange === false;
      optionsList = options();

      if (!value) {
        $typeahead.clear();

        return;
      }

      if (!Array.isArray(value)) {
        value = [value];
      }

      lastValidValue = value;

      if (params.freeInput === false) {
        value = value.filter(function(item) {
          return optionsList.some(function(option) {
            return item.toString() === option[valueProp].toString();
          });
        });
      } else {
        value.forEach(item => {
          optionsList.forEach(function(option) {
            if (option[valueProp].toString() !== item.toString()) {
              $typeahead.addOption({ id: item, label: item });
            }
          });
        });
        optionsList = options();
        $typeahead.refreshOptions(false);
      }

      $typeahead.setValue(value);
    }

    /**
     * Clears the selection of values.
     * @param {Boolean} triggerChange - If FALSE, change callback will not be triggered
     * @returns {undefined}
     */
    function clear(triggerChange) {
      set(null, triggerChange);
    }

    /**
     * Add a change listener to the typeahead
     * @param {Function} fn - Callback that handles the new value
     * @returns {undefined}
     */
    function addChangeListener(fn) {
      changeListeners.push(fn);
    }

    /**
     * Attach observers
     * @returns {undefined}
     */
    function attachObservers() {
      $typeahead.on('change', function() {
        if (!skipOnChange) {
          changeListeners.forEach(function(fn) {
            fn.call(instance, $typeahead.items);
          });
        } else {
          skipOnChange = false;
        }
      });
    }

    attachObservers();

    /**
     * Sets or gets the list of options available in the Typeahead UI
     * @param {Array} list - Array of new list of options
     * @returns {undefined}
     */
    function options(list) {
      var op = typeof list === 'function' ? list() : list;

      if (!op) {
        return Object.values($typeahead.options);
      }

      Promise.resolve(op).then(function(newOptions) {
        if (!Array.isArray(newOptions)) {
          $typeahead.clearOptions();

          return;
        }

        $typeahead.clear();
        $typeahead.clearOptions();
        $typeahead.addOption(newOptions);
        $typeahead.refreshOptions(false);
        optionsList = options();
        valueProp = optionsList.length && optionsList[0].id ? 'id' : 'label';

        $typeahead.destroy();

        setTimeout(() => {
          initTypeahead();

          if (lastValidValue.length) {
            set(lastValidValue);
          }
        }, 0);
      });
    }

    /**
     * Locks the typeahead input, preventing user interaction and dropdown opening
     * @returns {undefined}
     */
    function lock() {
      isLocked = true;
      $typeahead.$control_input.prop('disabled', true);
      overrideOpenBehavior();
      $typeahead.close();
    }

    /**
     * Unlocks the typeahead input, restoring normal user interaction
     * @returns {undefined}
     */
    function unlock() {
      isLocked = false;
      $typeahead.$control_input.prop('disabled', false);
      restoreOpenBehavior();
    }

    /**
     * Overrides the typeahead's open behavior to prevent dropdown opening when locked
     * @private
     * @returns {undefined}
     */
    function overrideOpenBehavior() {
      if (!$typeahead._originalOpen) {
        $typeahead._originalOpen = $typeahead.open;

        $typeahead.open = function() {
          if (!isLocked) {
            return this._originalOpen.call(this);
          }
          // Do nothing if locked
        };
      }
    }

    /**
     * Restores the original open behavior of the typeahead
     * @private
     * @returns {undefined}
     */
    function restoreOpenBehavior() {
      if ($typeahead._originalOpen) {
        $typeahead.open = $typeahead._originalOpen;
        delete $typeahead._originalOpen;
      }
    }


    instance.$el = $el;
    instance.get = get;
    instance.set = set;
    instance.clear = clear;
    instance.change = addChangeListener;
    instance.options = options;
    instance.lock = lock;
    instance.unlock = unlock;

    // Cache typeahead instance as jQuery data
    $el.data('flTypeahead', instance);

    return instance;
  };

  /**
   * Get an instance of typeahead
   * @param {String|Node|jQuery} el - Selector or node for the target element
   * @returns {Object} Typeahead instance
   */
  AppBuilder.UI.Typeahead.get = function(el) {
    return $(el).data('flTypeahead');
  };
})(window);
