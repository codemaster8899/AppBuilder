(function(w) {
  w.AppBuilder = w.AppBuilder || {};

  const AppBuilder = w.AppBuilder;

  AppBuilder.UI = AppBuilder.UI || {};

  /**
   * Configures an address field UI.
   *
   * @param {String|Node|jQuery} el - Selector or node for the target element
   * @returns {Object} Address field instance
   */
  AppBuilder.UI.AddressField = function(el) {
    const appId = AppBuilder.Env.get('appId');
    const $el = $(el);
    const $input = $el.find('input[type="text"]');
    let instance = $el.data('flAddressField');

    if (instance) {
      return instance;
    }

    instance = {};

    const changeListeners = [];
    let skipOnChange = false;

    if (!$el.length) {
      throw new Error('Target element is missing');
    }

    function getAutocompleteSuggestions(input, countryRestrictions) {
      try {
        const components = countryRestrictions.map(country => `country:${country}`).join('|');

        return AppBuilder.API.request({
          url: `v1/apps/${appId}/maps/autocomplete?input=${encodeURIComponent(input)}${components ? `&components=${encodeURIComponent(components)}` : ''}`
        }).then(function(response) {
          return Promise.resolve(response.predictions);
        }).then(function(predictions) {
          if (!predictions || !Array.isArray(predictions)) {
            throw new Error('Invalid data format: predictions should be an array');
          }

          return predictions.map(prediction => ({
            label: prediction.description,
            id: prediction.place_id
          }));
        });
      } catch (error) {
        console.error('Error fetching autocomplete suggestions:', error);

        return [];
      }
    }

    function getAddressComponents(id) {
      try {
        return AppBuilder.API.request({
          url: `v1/apps/${appId}/maps/places/detail?inputtype=textquery&place_id=${id}&fields=address_components`
        }).then(function(response) {
          return Promise.resolve(response.result);
        }).then(function(result) {
          return result.address_components;
        })
          .catch(function(error) {
            console.error('Error fetching address components:', error);
          });
      } catch (error) {
        console.error('Error fetching address components:', error);

        return [];
      }
    }

    /**
     * Gets the value of the address field
     * @returns {String} Address value
     */
    function get() {
      return $input.val();
    }

    /**
     * Sets the value of the address field
     * @param {String} value - New value for the address field
     * @param {Boolean} [triggerChange=true] - If FALSE, change callback will not be triggered
     * @returns {undefined}
     */
    function set(value, triggerChange) {
      value = value || '';
      skipOnChange = triggerChange === false;
      $input.val(value);

      if (!skipOnChange) {
        onChange(value);
      } else {
        skipOnChange = false;
      }
    }

    /**
     * Clear the address value
     * @param {Boolean} [triggerChange=true] - If FALSE, change callback will not be triggered
     * @returns {undefined}
     */
    function clear(triggerChange) {
      skipOnChange = triggerChange === false;
      $input.val('');
      $el.removeClass('has-value');

      if (!skipOnChange) {
        onChange('');
      } else {
        skipOnChange = false;
      }
    }

    /**
     * Add a change listener to the address field
     * @param {Function} fn - Callback that handles the new value
     * @returns {undefined}
     */
    function addChangeListener(fn) {
      changeListeners.push(fn);
    }

    /**
     * Trigger change callbacks
     * @param {String} value - New value
     * @returns {undefined}
     */
    function onChange(value) {
      value = value || '';
      changeListeners.forEach(function(fn) {
        fn.call(instance, value);
      });
    }

    function attachObservers() {
      $input.on('input', function() {
        const value = $input.val();

        onChange(value);
      });
    }

    attachObservers();

    instance.$el = $el;
    instance.get = get;
    instance.set = set;
    instance.clear = clear;
    instance.change = addChangeListener;

    instance.getAutocompleteSuggestions = getAutocompleteSuggestions;
    instance.getAddressComponents = getAddressComponents;

    $el.data('flAddressField', instance);

    return instance;
  };

  /**
   * Get an instance of address field
   * @param {String|Node|jQuery} el - Selector or node for the target element
   * @returns {Object} Address field instance
   */
  AppBuilder.UI.AddressField.get = function(el) {
    return $(el).data('flAddressField');
  };
})(window);
